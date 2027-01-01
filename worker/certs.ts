// Paid course certificates (Dodo Payments). Lessons stay free. A learner buys certificates for one or
// several live courses in one payment; prices, the New Year sale and bundle discounts are in
// src/lib/certPrice.ts and the total is always worked out here, never taken from the page.
//   1. POST /api/cert/checkout { courses: [...], name } -> saves an order with one pending certificate per
//      course, creates a Dodo checkout session for the certificate product with the total as its amount
//      (a "pay what you want" product, so the server sets the price) and returns its URL.
//   2. Dodo sends the learner back to /certificates/?order=<id>&payment_id=...&status=...
//   3. POST /api/dodo/webhook (payment.succeeded, signed) marks the order and its certificates paid, if the
//      amount paid covers the order. As a fallback for a slow webhook, GET /api/cert/order asks Dodo about
//      the payment_id from the return URL.
//      refund.succeeded cancels certificates: all of them when everything paid is refunded, or the ones not
//      issued yet when a partial refund covers their equal share (the rule on /refunds/).
//   4. A paid certificate is issued (gets its date) when the learner, having finished every lesson of the
//      course, opens it: POST /api/cert/claim. Bought before finishing = price locked in, unlocks later.
//   5. GET /api/cert/status?id= shows a paid certificate; /verify/?id= uses it (the LinkedIn credential URL)
//      and only calls it valid once issued.
// Certificates live in their own SQLite Durable Object (Certs), so deleting an account never deletes a
// certificate someone paid for.
// Settings (Cloudflare dashboard -> pythoncrunch -> Settings -> Variables and Secrets):
//   DODO_PAYMENTS_API_KEY  secret, Dodo API key (test key while DODO_MODE is "test")
//   DODO_WEBHOOK_SECRET    secret, the webhook's signing secret (whsec_...)
//   DODO_CERT_PRODUCT_ID   the certificate product (pdt_...), one-time, "Pay what you want" on; test and
//                          live ids differ
// DODO_MODE ("test" or "live") is in wrangler.jsonc vars. Test mode: pages keep the free certificate for
// everyone except testers (/certificates/?certtest=1), and certificates bought with a test payment say so
// on /verify/ and on the image. Paid certificates are off until all three settings exist.
import { DurableObject } from 'cloudflare:workers';
import { COURSES } from '../src/courses';
import { quote, MAX_COURSES } from '../src/lib/certPrice';

export interface CertEnv {
  CERTS: DurableObjectNamespace<Certs>;
  AUTH_BURST?: RateLimit;
  DODO_PAYMENTS_API_KEY?: string;
  DODO_WEBHOOK_SECRET?: string;
  DODO_CERT_PRODUCT_ID?: string;
  DODO_MODE?: string;
  DODO_FAKE?: string; // local tests only: skip the Dodo API and return a fake checkout URL
}

type CertRow = { id: string; order_id: string; course: string; name: string; status: string; paid: number | null; issued: number | null; mode: string };
type OrderRow = { id: string; courses: string; name: string; amount: number; status: string; created: number; paid: number | null; mode: string };
type PaidInfo = { paymentId: string; amount?: number; currency?: string; email?: string };

const DAY = 86_400_000;
const ID_RE = /^PC-[A-Z2-9]{10}$/;
const ORDER_RE = /^OR-[A-Z2-9]{12}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, so ids read back easily

export class Certs extends DurableObject<CertEnv> {
  constructor(ctx: DurableObjectState, env: CertEnv) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    // amount is in whole rupees (what the order should cost); paid_amount is what Dodo reports, in paise.
    sql.exec(`CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, courses TEXT NOT NULL, name TEXT NOT NULL, amount INTEGER NOT NULL,
      status TEXT NOT NULL, created INTEGER NOT NULL, paid INTEGER, payment_id TEXT, paid_amount INTEGER, currency TEXT, email TEXT, mode TEXT NOT NULL)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS certs (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, course TEXT NOT NULL, name TEXT NOT NULL,
      status TEXT NOT NULL, created INTEGER NOT NULL, paid INTEGER, issued INTEGER, mode TEXT NOT NULL)`);
    // Refunds by payment, and a second payment for an order that was already paid (a double charge).
    sql.exec('CREATE TABLE IF NOT EXISTS refunds (id TEXT PRIMARY KEY, payment_id TEXT NOT NULL, amount INTEGER)');
    sql.exec('CREATE TABLE IF NOT EXISTS extra_payments (payment_id TEXT PRIMARY KEY, order_id TEXT NOT NULL, amount INTEGER)');
    sql.exec('CREATE INDEX IF NOT EXISTS certs_order ON certs (order_id)');
  }

  createOrder(order: { id: string; courses: string[]; name: string; amount: number; mode: string }, certIds: string[]) {
    const now = Date.now(), sql = this.ctx.storage.sql;
    // Unpaid orders older than a week are dropped (their checkout links have long expired).
    sql.exec("DELETE FROM certs WHERE status = 'pending' AND created < ?", now - 7 * DAY);
    sql.exec("DELETE FROM orders WHERE status = 'pending' AND created < ?", now - 7 * DAY);
    sql.exec("INSERT INTO orders (id, courses, name, amount, status, created, mode) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
      order.id, order.courses.join(','), order.name, order.amount, now, order.mode);
    order.courses.forEach((course, i) => sql.exec("INSERT INTO certs (id, order_id, course, name, status, created, mode) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
      certIds[i], order.id, course, order.name, now, order.mode));
  }

  order(id: string): { order: OrderRow; certs: CertRow[] } | null {
    const order = this.ctx.storage.sql.exec<OrderRow>('SELECT id, courses, name, amount, status, created, paid, mode FROM orders WHERE id = ?', id).toArray()[0];
    if (!order) return null;
    const certs = this.ctx.storage.sql.exec<CertRow>('SELECT id, order_id, course, name, status, paid, issued, mode FROM certs WHERE order_id = ? ORDER BY rowid', id).toArray();
    return { order, certs };
  }

  cert(id: string): CertRow | null {
    return this.ctx.storage.sql.exec<CertRow>('SELECT id, order_id, course, name, status, paid, issued, mode FROM certs WHERE id = ?', id).toArray()[0] || null;
  }

  /** Real (live mode) orders paid since `since`; refunded ones don't count. */
  paidSince(since: number): { orders: number; rupees: number } {
    return this.ctx.storage.sql.exec<{ orders: number; rupees: number }>("SELECT COUNT(*) AS orders, COALESCE(SUM(amount), 0) AS rupees FROM orders WHERE status = 'paid' AND mode = 'live' AND paid >= ?", since).one();
  }

  /** Marks an order and its certificates paid, once. Holds back (and logs) a payment smaller than the order. */
  markPaid(orderId: string, p: PaidInfo): 'paid' | 'unknown' | 'short' {
    const found = this.order(orderId);
    if (!found) return 'unknown';
    if (found.order.status === 'paid' || found.order.status === 'refunded') {
      // A repeated webhook, or the learner paid twice: remember the second payment, so refunding one keeps the certificates.
      this.ctx.storage.sql.exec('INSERT OR IGNORE INTO extra_payments (payment_id, order_id, amount) SELECT ?, id, ? FROM orders WHERE id = ? AND payment_id <> ?',
        p.paymentId, p.amount ?? null, orderId, p.paymentId);
      return 'paid';
    }
    if (p.amount !== undefined && (p.amount < found.order.amount * 100 || (p.currency && p.currency !== 'INR'))) {
      this.ctx.storage.sql.exec("UPDATE orders SET status = 'review', payment_id = ?, paid_amount = ?, currency = ? WHERE id = ?", p.paymentId, p.amount, p.currency ?? null, orderId);
      return 'short';
    }
    const now = Date.now(), sql = this.ctx.storage.sql;
    sql.exec("UPDATE orders SET status = 'paid', paid = ?, payment_id = ?, paid_amount = ?, currency = ?, email = ? WHERE id = ?",
      now, p.paymentId, p.amount ?? null, p.currency ?? null, p.email ? p.email.slice(0, 200) : null, orderId);
    sql.exec("UPDATE certs SET status = 'paid', paid = ? WHERE order_id = ?", now, orderId);
    return 'paid';
  }

  /** A finished refund. amount is in paise; null means the whole payment. Safe to call twice for one refund. */
  refund(refundId: string, paymentId: string, amount: number | null): 'unknown' | 'kept' | 'some' | 'all' {
    const sql = this.ctx.storage.sql;
    type O = { id: string; amount: number; paid_amount: number | null; payment_id: string };
    const o = sql.exec<O>(`SELECT id, amount, paid_amount, payment_id FROM orders WHERE payment_id = ?1
      OR id = (SELECT order_id FROM extra_payments WHERE payment_id = ?1)`, paymentId).toArray()[0];
    if (!o) return 'unknown';
    sql.exec('INSERT OR IGNORE INTO refunds (id, payment_id, amount) VALUES (?, ?, ?)', refundId, paymentId, amount);
    const price = o.paid_amount ?? o.amount * 100;
    const kept = [{ id: o.payment_id, amount: price }, ...sql.exec<{ id: string; amount: number | null }>(
      'SELECT payment_id AS id, amount FROM extra_payments WHERE order_id = ?', o.id).toArray()].reduce((sum, p) => {
      const paid = p.amount ?? price;
      const back = sql.exec<{ amount: number | null }>('SELECT amount FROM refunds WHERE payment_id = ?', p.id).toArray().reduce((n, r) => n + (r.amount ?? paid), 0);
      return sum + Math.max(0, paid - back);
    }, 0);
    if (kept >= price) return 'kept'; // one of two payments refunded
    if (kept === 0) {
      sql.exec("UPDATE orders SET status = 'refunded' WHERE id = ?", o.id);
      sql.exec("UPDATE certs SET status = 'refunded' WHERE order_id = ?", o.id);
      return 'all';
    }
    const certs = this.order(o.id)!.certs, issued = certs.filter((c) => c.issued).length;
    // Rs 1 of slack for rounding the equal share.
    if (!issued || issued === certs.length || kept > (price * issued) / certs.length + 100) return 'kept';
    sql.exec("UPDATE certs SET status = 'refunded' WHERE order_id = ? AND issued IS NULL", o.id);
    return 'some';
  }

  /** Issues a paid certificate (sets its date) the first time the learner opens it after finishing. */
  claim(id: string): CertRow | null {
    const c = this.cert(id);
    if (!c || c.status !== 'paid') return c;
    if (!c.issued) this.ctx.storage.sql.exec('UPDATE certs SET issued = ? WHERE id = ?', Date.now(), id);
    return this.cert(id);
  }
}

// ---------- helpers ----------

const store = (env: CertEnv) => env.CERTS.get(env.CERTS.idFromName('certs'));
export const paidOrders = (env: CertEnv, since: number) => store(env).paidSince(since);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const LIVE = new Map(COURSES.filter((c) => c.status === 'live').map((c) => [c.key, c.name]));
const enabled = (env: CertEnv) => !!(env.DODO_PAYMENTS_API_KEY && env.DODO_WEBHOOK_SECRET && env.DODO_CERT_PRODUCT_ID) || !!env.DODO_FAKE;
const mode = (env: CertEnv) => (env.DODO_MODE === 'live' ? 'live' : 'test');
const apiBase = (env: CertEnv) => (mode(env) === 'live' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com');

function newId(prefix: string, n: number) {
  return prefix + [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ABC[b % ABC.length]).join('');
}

/** A printable name: no control characters or angle brackets, single spaces, at most 60 characters. */
export function cleanName(s: unknown): string {
  if (typeof s !== 'string') return '';
  return s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

const certView = (c: CertRow) => ({
  id: c.id, course: c.course, courseName: LIVE.get(c.course) || c.course, status: c.status === 'paid' ? 'paid' : 'pending',
  name: c.name, issued: c.issued, test: c.mode !== 'live',
});

async function dodo(env: CertEnv, path: string, init: RequestInit = {}) {
  return fetch(apiBase(env) + path, {
    ...init,
    headers: { authorization: `Bearer ${env.DODO_PAYMENTS_API_KEY}`, 'content-type': 'application/json', ...(init.headers || {}) },
  });
}

// ---------- webhook signature (Standard Webhooks, as Dodo uses) ----------

const b64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function verifyWebhook(secret: string, id: string, ts: string, sigHeader: string, body: string, now = Date.now()): Promise<boolean> {
  if (!secret || !id || !ts || !sigHeader) return false;
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false; // 5 minutes, like the Standard Webhooks libraries
  let keyBytes: Uint8Array;
  try { keyBytes = Uint8Array.from(atob(secret.replace(/^whsec_/, '')), (c) => c.charCodeAt(0)); } catch { return false; }
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  return sigHeader.split(' ').some((part) => {
    const [v, sig] = part.split(',');
    return v === 'v1' && !!sig && sameText(sig, want);
  });
}

// ---------- routes ----------

async function checkout(request: Request, env: CertEnv) {
  if (!enabled(env)) return json({ error: 'Paid certificates are not set up yet.' }, 503);
  let body: { courses?: unknown; name?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const courses = Array.isArray(body.courses) ? [...new Set(body.courses.filter((k): k is string => typeof k === 'string'))] : [];
  const name = cleanName(body.name);
  if (!courses.length || courses.length > MAX_COURSES || courses.some((k) => !LIVE.has(k))) return json({ error: 'Pick at least one course.' }, 400);
  if (name.length < 2) return json({ error: 'Please type your full name.' }, 400);
  if (env.AUTH_BURST) {
    const ip = request.headers.get('cf-connecting-ip') || 'local';
    if (!(await env.AUTH_BURST.limit({ key: `cert|${ip}` })).success) return json({ error: 'Too many tries. Wait a minute and try again.' }, 429);
  }

  const q = quote(courses.length);
  const orderId = newId('OR-', 12);
  await store(env).createOrder({ id: orderId, courses, name, amount: q.total, mode: mode(env) }, courses.map(() => newId('PC-', 10)));
  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/certificates/?order=${orderId}`;
  if (env.DODO_FAKE) return json({ order: orderId, total: q.total, url: `${returnUrl}&payment_id=pay_fake_${orderId}&status=succeeded` });

  const res = await dodo(env, '/checkouts', {
    method: 'POST',
    body: JSON.stringify({
      product_cart: [{ product_id: env.DODO_CERT_PRODUCT_ID, quantity: 1, amount: q.total * 100 }], // paise
      return_url: returnUrl,
      cancel_url: `${origin}/certificates/`,
      metadata: { order_id: orderId, courses: courses.join(','), count: courses.length },
    }),
  });
  if (!res.ok) {
    console.log('dodo checkout failed', res.status, await res.text());
    return json({ error: 'We could not open the payment page just now. Please try again in a little while.' }, 502);
  }
  const out = await res.json<{ checkout_url?: string | null }>();
  if (!out.checkout_url || !out.checkout_url.startsWith('https://')) return json({ error: 'We could not open the payment page just now.' }, 502);
  return json({ order: orderId, total: q.total, url: out.checkout_url });
}

type Payment = { payment_id?: string; status?: string; metadata?: Record<string, unknown>; total_amount?: number; currency?: string; customer?: { email?: string } };
type Refund = { refund_id?: string; is_partial?: boolean; amount?: number | null };
const paidInfo = (pid: string, p: Payment): PaidInfo => ({ paymentId: pid, amount: p.total_amount, currency: p.currency, email: p.customer?.email });

async function order(env: CertEnv, url: URL) {
  const id = url.searchParams.get('id') || '';
  if (!ORDER_RE.test(id)) return json({ error: 'Not found.' }, 404);
  const s = store(env);
  let found = await s.order(id);
  if (!found) return json({ error: 'Not found.' }, 404);

  // Fallback for a webhook that hasn't arrived yet: ask Dodo about the payment from the return URL.
  const pid = url.searchParams.get('payment_id') || '';
  if (found.order.status === 'pending' && /^[\w-]{4,80}$/.test(pid)) {
    if (env.DODO_FAKE && pid === `pay_fake_${id}`) {
      await s.markPaid(id, { paymentId: pid });
    } else if (env.DODO_PAYMENTS_API_KEY) {
      const res = await dodo(env, `/payments/${encodeURIComponent(pid)}`);
      if (res.ok) {
        const p = await res.json<Payment>();
        if (p.status === 'succeeded' && p.metadata?.order_id === id) await s.markPaid(id, paidInfo(pid, p));
      } else console.log('dodo payment lookup failed', res.status);
    }
    found = (await s.order(id))!;
  }
  const st = found.order.status === 'paid' ? 'paid' : found.order.status === 'review' || found.order.status === 'refunded' ? found.order.status : 'pending';
  return json({
    id, status: st, total: found.order.amount,
    certs: st === 'paid' ? found.certs.filter((c) => c.status === 'paid').map(certView) : found.certs.map((c) => ({ course: c.course, courseName: LIVE.get(c.course) || c.course })),
  });
}

/** Public: a paid certificate. /verify/ calls it valid only once issued. */
async function status(env: CertEnv, url: URL) {
  const id = url.searchParams.get('id') || '';
  const c = ID_RE.test(id) ? await store(env).cert(id) : null;
  if (c?.status === 'refunded') return json({ id: c.id, course: c.course, courseName: LIVE.get(c.course) || c.course, status: 'refunded' });
  if (!c || c.status !== 'paid') return json({ error: 'Not found.' }, 404);
  return json(certView(c));
}

async function claim(request: Request, env: CertEnv) {
  let body: { id?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const id = typeof body.id === 'string' ? body.id : '';
  const c = ID_RE.test(id) ? await store(env).claim(id) : null;
  if (!c || c.status !== 'paid') return json({ error: 'Not found.' }, 404);
  return json(certView(c));
}

async function webhook(request: Request, env: CertEnv) {
  if (!env.DODO_WEBHOOK_SECRET) return json({ error: 'Not set up.' }, 503);
  const body = await request.text();
  const h = request.headers;
  const ok = await verifyWebhook(env.DODO_WEBHOOK_SECRET, h.get('webhook-id') || '', h.get('webhook-timestamp') || '', h.get('webhook-signature') || '', body);
  if (!ok) return json({ error: 'Bad signature.' }, 401);
  let event: { type?: string; data?: Payment & Refund };
  try { event = JSON.parse(body); } catch { return json({ error: 'Bad request.' }, 400); }
  if (event.type === 'payment.succeeded' && event.data) {
    const d = event.data;
    const id = typeof d.metadata?.order_id === 'string' ? d.metadata.order_id : '';
    if (ORDER_RE.test(id) && d.payment_id && (!d.status || d.status === 'succeeded')) {
      const r = await store(env).markPaid(id, paidInfo(d.payment_id, d));
      if (r !== 'paid') console.log('dodo webhook: order not marked paid', r, id, d.payment_id, d.total_amount, d.currency);
    }
  }
  if (event.type === 'refund.succeeded' && event.data?.refund_id && event.data.payment_id) {
    const d = event.data;
    const r = await store(env).refund(d.refund_id!, d.payment_id!, d.is_partial && typeof d.amount === 'number' ? d.amount : null);
    console.log('dodo webhook: refund', r, d.refund_id, d.payment_id);
  }
  return json({ ok: true }); // other events are acknowledged and ignored
}

export async function handleCerts(request: Request, env: CertEnv, url: URL): Promise<Response | null> {
  const p = url.pathname, m = request.method;
  if (p === '/api/dodo/webhook' && m === 'POST') return webhook(request, env);
  if (p === '/api/cert/config' && m === 'GET') return json({ enabled: enabled(env), mode: mode(env) });
  if (p === '/api/cert/order' && m === 'GET') return order(env, url);
  if (p === '/api/cert/status' && m === 'GET') return status(env, url);
  if (p === '/api/cert/checkout' && m === 'POST') return checkout(request, env);
  if (p === '/api/cert/claim' && m === 'POST') return claim(request, env);
  return null;
}
