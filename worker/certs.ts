// Paid course certificates (Dodo Payments). Lessons stay free; when a learner has finished every lesson
// of a course, the certificate box offers "Pay ₹299 and get my certificate". Flow:
//   1. POST /api/cert/checkout { course, name }   -> saves a pending certificate (random id), creates a
//      Dodo checkout session for the certificate product and returns its URL; the page goes there.
//   2. Dodo sends the learner back to /<course>/?cert=<id>&payment_id=...&status=...
//   3. POST /api/dodo/webhook (payment.succeeded, signed) marks the certificate paid. As a fallback for a
//      slow webhook, GET /api/cert/status also asks Dodo about the payment_id from the return URL.
//   4. GET /api/cert/status?id=  returns the certificate once paid (name, course, date); the page draws it,
//      and /verify/?id= shows it to anyone (that is what the LinkedIn "credential URL" points to).
// Certificates live in their own SQLite Durable Object (Certs), so deleting an account never deletes a
// certificate someone paid for.
// Settings (Cloudflare dashboard -> pythoncrunch -> Settings -> Variables and Secrets):
//   DODO_PAYMENTS_API_KEY  secret, Dodo API key (test key while DODO_MODE is "test")
//   DODO_WEBHOOK_SECRET    secret, the webhook's signing secret (whsec_...)
//   DODO_CERT_PRODUCT_ID   the one-time ₹299 certificate product (pdt_...); test and live ids differ
// In wrangler.jsonc vars: DODO_MODE ("test" or "live") and CERT_PRICE_INR (the price shown on the page;
// the amount charged is the product's price in Dodo). Paid certificates are off until all three are set.
import { DurableObject } from 'cloudflare:workers';
import { COURSES } from '../src/courses';

export interface CertEnv {
  CERTS: DurableObjectNamespace<Certs>;
  AUTH_BURST?: RateLimit;
  DODO_PAYMENTS_API_KEY?: string;
  DODO_WEBHOOK_SECRET?: string;
  DODO_CERT_PRODUCT_ID?: string;
  DODO_MODE?: string;
  CERT_PRICE_INR?: string;
  DODO_FAKE?: string; // local tests only: skip the Dodo API call and return a fake checkout URL
}

export type Cert = { id: string; course: string; name: string; status: 'pending' | 'paid'; created: number; paid: number | null };

const DAY = 86_400_000;
const ID_RE = /^PC-[A-Z2-9]{10}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, so ids read back easily

export class Certs extends DurableObject<CertEnv> {
  constructor(ctx: DurableObjectState, env: CertEnv) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS certs (id TEXT PRIMARY KEY, course TEXT NOT NULL, name TEXT NOT NULL,
      status TEXT NOT NULL, created INTEGER NOT NULL, paid INTEGER, payment_id TEXT, amount INTEGER, currency TEXT, email TEXT)`);
  }

  create(id: string, course: string, name: string) {
    const now = Date.now();
    this.ctx.storage.sql.exec("DELETE FROM certs WHERE status = 'pending' AND created < ?", now - 7 * DAY);
    this.ctx.storage.sql.exec("INSERT INTO certs (id, course, name, status, created) VALUES (?, ?, ?, 'pending', ?)", id, course, name, now);
  }

  get(id: string): (Cert & { payment_id: string | null }) | null {
    return this.ctx.storage.sql.exec<Cert & { payment_id: string | null }>(
      'SELECT id, course, name, status, created, paid, payment_id FROM certs WHERE id = ?', id).toArray()[0] || null;
  }

  /** Marks a certificate paid (once; later calls keep the first payment). */
  markPaid(id: string, p: { paymentId: string; amount?: number; currency?: string; email?: string }): boolean {
    const row = this.get(id);
    if (!row) return false;
    if (row.status !== 'paid') {
      this.ctx.storage.sql.exec("UPDATE certs SET status = 'paid', paid = ?, payment_id = ?, amount = ?, currency = ?, email = ? WHERE id = ?",
        Date.now(), p.paymentId, p.amount ?? null, p.currency ?? null, p.email ? p.email.slice(0, 200) : null, id);
    }
    return true;
  }
}

// ---------- helpers ----------

const certs = (env: CertEnv) => env.CERTS.get(env.CERTS.idFromName('certs'));
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const LIVE = new Map(COURSES.filter((c) => c.status === 'live').map((c) => [c.key, c.name]));
const enabled = (env: CertEnv) => !!(env.DODO_PAYMENTS_API_KEY && env.DODO_WEBHOOK_SECRET && env.DODO_CERT_PRODUCT_ID) || !!env.DODO_FAKE;
const apiBase = (env: CertEnv) => (env.DODO_MODE === 'live' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com');

function newId() {
  const r = crypto.getRandomValues(new Uint8Array(10));
  return 'PC-' + [...r].map((b) => ABC[b % ABC.length]).join('');
}

/** A printable name: no control characters or angle brackets, single spaces, at most 60 characters. */
export function cleanName(s: unknown): string {
  if (typeof s !== 'string') return '';
  return s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

function publicCert(c: Cert) {
  return c.status === 'paid'
    ? { id: c.id, status: 'paid', course: c.course, courseName: LIVE.get(c.course) || c.course, name: c.name, issued: c.paid }
    : { id: c.id, status: c.status, course: c.course };
}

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
  let body: { course?: unknown; name?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const course = typeof body.course === 'string' ? body.course : '';
  const name = cleanName(body.name);
  if (!LIVE.has(course)) return json({ error: 'Unknown course.' }, 400);
  if (name.length < 2) return json({ error: 'Please type your full name.' }, 400);
  if (env.AUTH_BURST) {
    const ip = request.headers.get('cf-connecting-ip') || 'local';
    if (!(await env.AUTH_BURST.limit({ key: `cert|${ip}` })).success) return json({ error: 'Too many tries. Wait a minute and try again.' }, 429);
  }

  const id = newId();
  await certs(env).create(id, course, name);
  const origin = new URL(request.url).origin;
  const returnUrl = `${origin}/${course}/?cert=${id}`;
  if (env.DODO_FAKE) return json({ id, url: `${returnUrl}&payment_id=pay_fake_${id}&status=succeeded` });

  const res = await dodo(env, '/checkouts', {
    method: 'POST',
    body: JSON.stringify({
      product_cart: [{ product_id: env.DODO_CERT_PRODUCT_ID, quantity: 1 }],
      return_url: returnUrl,
      cancel_url: `${origin}/${course}/#certificate`,
      metadata: { cert_id: id, course },
    }),
  });
  if (!res.ok) {
    console.log('dodo checkout failed', res.status, await res.text());
    return json({ error: 'We could not open the payment page just now. Please try again in a little while.' }, 502);
  }
  const out = await res.json<{ checkout_url?: string | null }>();
  if (!out.checkout_url || !out.checkout_url.startsWith('https://')) return json({ error: 'We could not open the payment page just now.' }, 502);
  return json({ id, url: out.checkout_url });
}

type Payment = { payment_id?: string; status?: string; metadata?: Record<string, unknown>; total_amount?: number; currency?: string; customer?: { email?: string } };

async function status(env: CertEnv, url: URL) {
  const id = url.searchParams.get('id') || '';
  if (!ID_RE.test(id)) return json({ error: 'Not found.' }, 404);
  const store = certs(env);
  let cert = await store.get(id);
  if (!cert) return json({ error: 'Not found.' }, 404);

  // Fallback for a webhook that hasn't arrived yet: ask Dodo about the payment from the return URL.
  const pid = url.searchParams.get('payment_id') || '';
  if (cert.status === 'pending' && /^[\w-]{4,80}$/.test(pid)) {
    if (env.DODO_FAKE && pid === `pay_fake_${id}`) {
      await store.markPaid(id, { paymentId: pid });
    } else if (env.DODO_PAYMENTS_API_KEY) {
      const res = await dodo(env, `/payments/${encodeURIComponent(pid)}`);
      if (res.ok) {
        const p = await res.json<Payment>();
        if (p.status === 'succeeded' && p.metadata?.cert_id === id) {
          await store.markPaid(id, { paymentId: pid, amount: p.total_amount, currency: p.currency, email: p.customer?.email });
        }
      } else console.log('dodo payment lookup failed', res.status);
    }
    cert = (await store.get(id))!;
  }
  return json(publicCert(cert));
}

async function webhook(request: Request, env: CertEnv) {
  if (!env.DODO_WEBHOOK_SECRET) return json({ error: 'Not set up.' }, 503);
  const body = await request.text();
  const h = request.headers;
  const ok = await verifyWebhook(env.DODO_WEBHOOK_SECRET, h.get('webhook-id') || '', h.get('webhook-timestamp') || '', h.get('webhook-signature') || '', body);
  if (!ok) return json({ error: 'Bad signature.' }, 401);
  let event: { type?: string; data?: Payment };
  try { event = JSON.parse(body); } catch { return json({ error: 'Bad request.' }, 400); }
  if (event.type === 'payment.succeeded' && event.data) {
    const d = event.data;
    const id = typeof d.metadata?.cert_id === 'string' ? d.metadata.cert_id : '';
    if (ID_RE.test(id) && d.payment_id && (!d.status || d.status === 'succeeded')) {
      const found = await certs(env).markPaid(id, { paymentId: d.payment_id, amount: d.total_amount, currency: d.currency, email: d.customer?.email });
      if (!found) console.log('dodo webhook: unknown certificate', id, d.payment_id);
    }
  }
  return json({ ok: true }); // other events are acknowledged and ignored
}

export async function handleCerts(request: Request, env: CertEnv, url: URL): Promise<Response | null> {
  const p = url.pathname, m = request.method;
  if (p === '/api/dodo/webhook' && m === 'POST') return webhook(request, env);
  if (p === '/api/cert/config' && m === 'GET') {
    return json({ enabled: enabled(env), price: Number(env.CERT_PRICE_INR) || 299, currency: 'INR', mode: env.DODO_MODE === 'live' ? 'live' : 'test' });
  }
  if (p === '/api/cert/status' && m === 'GET') return status(env, url);
  if (p === '/api/cert/checkout' && m === 'POST') return checkout(request, env);
  return null;
}
