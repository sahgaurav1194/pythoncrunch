// Help and feedback: POST /api/support { kind, message, email, ref, page, step, level, site } emails the message to
// the owner's inbox and saves a copy for the weekly summary (worker/inbox.ts). Sent by the /help/ form and the
// "Report a problem" sheet on lessons (both src/lib/support.ts).
// Settings: the SUPPORT_EMAIL binding (wrangler.jsonc, Cloudflare Email Sending; free to verified destination
// addresses) and SUPPORT_TO (dashboard variable: the verified inbox; kept out of this public repo). Until both
// work the form tells learners to write to support@papacode.dev. Setup: docs/support.md.
import type { AskQuota } from './index';
import type { CertEnv } from './certs';
import { saveCopy, type Support } from './inbox';

export interface SupportEnv extends CertEnv {
  SUPPORT_EMAIL?: SendEmail;
  SUPPORT_TO?: string;
  SUPPORT_FAKE?: string; // local tests only: log the email instead of sending it
  SUPPORT: DurableObjectNamespace<Support>;
  SUPPORT_READ_KEY?: string; // secret: opens the saved copies (worker/inbox.ts)
  ASK_QUOTA: DurableObjectNamespace<AskQuota>;
  ASK_SALT?: string;
}

export const SUPPORT_ADDRESS = 'support@papacode.dev';
const KINDS: Record<string, string> = { payment: 'Payment or certificate', lesson: 'Chapter problem', bug: 'Something is broken', idea: 'Idea or feedback', review: 'Learner review', other: 'Question' };
const USER_DAILY = 8, SITE_DAILY = 150; // messages per visitor and for the whole site per UTC day

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const line = (s: unknown, n: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n) : '');
const EMAIL_RE = /^[^\s@<>"(),;:\\[\]]+@[^\s@<>"(),;:\\[\]]+\.[^\s@<>"(),;:\\[\]]{2,}$/;

/** What the owner needs to answer a payment question: the order behind a certificate or order id. */
async function orderNote(env: SupportEnv, ref: string): Promise<string> {
  const store = env.CERTS.get(env.CERTS.idFromName('certs'));
  const id = /^OR-[A-Z2-9]{12}$/.test(ref) ? ref : /^PC-[A-Z2-9]{10}$/.test(ref) ? (await store.cert(ref))?.order_id : '';
  const found = id ? await store.order(id) : null;
  if (!found) return `${ref} (not found in our orders)`;
  const day = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : 'no');
  return [`${ref}: order ${found.order.id}, Rs ${found.order.amount}, ${found.order.status}, paid ${day(found.order.paid)}`,
    ...found.certs.map((c) => `  ${c.id} ${c.course}, issued: ${day(c.issued)}${c.status === 'refunded' ? ', refunded' : ''}`)].join('\n');
}

export async function handleSupport(request: Request, env: SupportEnv): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (Number(request.headers.get('content-length') || 0) > 20_000) return json({ error: 'That message is too long.' }, 413);
  let b: Record<string, unknown>;
  try { b = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  if (!b || typeof b !== 'object') return json({ error: 'Bad request.' }, 400);
  if (b.site) return json({ ok: true }); // hidden field that only bots fill in

  const kind = typeof b.kind === 'string' && Object.hasOwn(KINDS, b.kind) ? b.kind : 'other';
  const message = typeof b.message === 'string' ? b.message.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 3000) : '';
  // Reviews (/reviews/) also carry the name to show, what they do, and the permission to publish.
  const review = kind === 'review' ? { name: line(b.name, 60), role: line(b.role, 80), ok: b.publish === true } : null;
  const email = line(b.email, 200), ref = line(b.ref, 40).toUpperCase();
  if (message.length < 5) return json({ error: 'Please tell us a little more.' }, 400);
  if (email && !EMAIL_RE.test(email)) return json({ error: 'That email address doesn\'t look right.' }, 400);
  if (kind === 'payment' && !email) return json({ error: 'Please add your email address, so we can reply.' }, 400);

  if (review && (!review.name || !review.ok)) return json({ error: 'Please add the name to show and tick the box, so we may publish your review.' }, 400);

  const off = `The form isn't working right now. Please email ${SUPPORT_ADDRESS} instead.`;
  if (!env.SUPPORT_FAKE && !(env.SUPPORT_EMAIL && env.SUPPORT_TO)) return json({ error: off }, 503);

  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (env.AUTH_BURST && !(await env.AUTH_BURST.limit({ key: `support|${ip}` })).success) return json({ error: 'Too many tries. Wait a minute and try again.' }, 429);
  const day = new Date().toISOString().slice(0, 10);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.ASK_SALT || 'papacode-support'}|${day}|${ip}`)));
  const who = [...hash.slice(0, 12)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const quota = env.ASK_QUOTA.get(env.ASK_QUOTA.idFromName('support'));
  if (!(await quota.take(day, who, USER_DAILY, SITE_DAILY)).ok) return json({ error: `We've had a lot of messages today. Please email ${SUPPORT_ADDRESS} instead.` }, 429);

  const page = line(b.page, 200), step = line(b.step, 80), level = line(b.level, 20);
  const order = ref ? await orderNote(env, ref).catch(() => ref) : '';
  const text = [
    message, '\n---',
    `About: ${KINDS[kind]}`,
    `Reply to: ${email || '(no email left, so no reply possible)'}`,
    page && `Page: ${new URL(request.url).origin}${page.startsWith('/') ? page : '/'}`,
    step && `Step: ${step}${level ? ` (${level})` : ''}`,
    order && `Order: ${order}`,
    review && `Show as: ${review.name}${review.role ? `, ${review.role}` : ''}\nMay be published: yes`,
    `Browser: ${line(request.headers.get('user-agent'), 200)}`,
  ].filter(Boolean).join('\n');
  const subject = `[PapaCode] ${KINDS[kind]}: ${line(kind === 'lesson' && page ? page : message, 70)}`;
  const copy = () => saveCopy(env, { via: 'form', kind, subject, text: review ? `${message}\n\nShow as: ${review.name}${review.role ? `, ${review.role}` : ''}\nMay be published: yes` : message, email, page, step, order });
  if (env.SUPPORT_FAKE) { await copy(); console.log('support (test)', subject, '\n' + text); return json({ ok: true }); }
  try {
    await env.SUPPORT_EMAIL!.send({ to: env.SUPPORT_TO!, from: { email: SUPPORT_ADDRESS, name: 'PapaCode help form' }, subject, text, ...(email ? { replyTo: email } : {}) });
  } catch (err) {
    console.log('support: email failed', String(err));
    await quota.refund(day, who);
    return json({ error: off }, 502);
  }
  await copy();
  return json({ ok: true });
}
