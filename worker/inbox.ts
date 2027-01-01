// Saved copies of support messages: the help form, "Report a problem" and emails to support@papacode.dev. The owner's
// inbox still gets every message; this copy exists so the weekly summary (a scheduled Claude task) can read support
// messages without access to that inbox. Copies are deleted after RETAIN_DAYS.
//   GET  /api/support/inbox?status=open|done|all&since=<ms>  the saved messages, newest first (at most 200)
//   POST /api/support/inbox { id, status: 'open' | 'done' } or { id, delete: true }
// Both need "Authorization: Bearer <SUPPORT_READ_KEY>" (a dashboard secret; the routes are off without it).
import { DurableObject } from 'cloudflare:workers';
import PostalMime from 'postal-mime';
import type { SupportEnv } from './support';

export const RETAIN_DAYS = 180; // the privacy page says 6 months: change both together
const DAY = 86_400_000;
const DAILY_MAX = 300; // saved copies a day, so spam can't fill the storage (the owner's inbox still gets the rest)

export type NewMessage = { via: 'form' | 'email'; kind: string; subject: string; text: string; email: string; page: string; step: string; order: string; key?: string };
type Row = Omit<NewMessage, 'key' | 'order'> & { id: number; at: number; ref: string; status: string };

export class Support extends DurableObject<SupportEnv> {
  constructor(ctx: DurableObjectState, env: SupportEnv) {
    super(ctx, env);
    // key = the email's Message-ID, so a retried delivery is saved once
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, via TEXT NOT NULL,
      kind TEXT NOT NULL, subject TEXT NOT NULL, text TEXT NOT NULL, email TEXT NOT NULL, page TEXT NOT NULL, step TEXT NOT NULL,
      ref TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', key TEXT UNIQUE)`);
  }

  private prune() {
    this.ctx.storage.sql.exec('DELETE FROM messages WHERE at < ?', Date.now() - RETAIN_DAYS * DAY);
  }

  async add(m: NewMessage): Promise<boolean> {
    const sql = this.ctx.storage.sql, now = Date.now();
    if (sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM messages WHERE at > ?', now - DAY).one().n >= DAILY_MAX) return false;
    sql.exec('INSERT OR IGNORE INTO messages (at, via, kind, subject, text, email, page, step, ref, key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      now, m.via, m.kind, m.subject, m.text, m.email, m.page, m.step, m.order, m.key || null);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + DAY);
    return true;
  }

  /** Once a day while anything is saved: delete what is past its time, even if no new message comes in. */
  async alarm() {
    this.prune();
    if (this.ctx.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM messages').one().n) await this.ctx.storage.setAlarm(Date.now() + DAY);
  }

  list(status: string, since: number): Row[] {
    this.prune();
    return this.ctx.storage.sql.exec<Row>(`SELECT id, at, via, kind, subject, text, email, page, step, ref, status FROM messages
      WHERE at >= ? AND (? = 'all' OR status = ?) ORDER BY id DESC LIMIT 200`, since, status, status).toArray();
  }

  mark(id: number, status: string): boolean {
    return this.ctx.storage.sql.exec('UPDATE messages SET status = ? WHERE id = ?', status, id).rowsWritten > 0;
  }

  remove(id: number): boolean {
    return this.ctx.storage.sql.exec('DELETE FROM messages WHERE id = ?', id).rowsWritten > 0;
  }
}

const store = (env: SupportEnv) => env.SUPPORT.get(env.SUPPORT.idFromName('support'));
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** Saves a copy. Never throws: the owner's email is the message that matters. */
export async function saveCopy(env: SupportEnv, m: NewMessage) {
  try {
    if (!(await store(env).add(m))) console.log('support: daily limit of saved copies reached');
  } catch (err) { console.log('support: copy not saved', String(err)); }
}

export async function allowed(request: Request, env: SupportEnv): Promise<boolean> {
  const want = env.SUPPORT_READ_KEY || '', got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (want.length < 24 || !got) return false;
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([digest(want), digest(got)]);
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

export async function handleInbox(request: Request, env: SupportEnv, url: URL): Promise<Response> {
  if (env.AUTH_BURST) {
    const ip = request.headers.get('cf-connecting-ip') || 'local';
    if (!(await env.AUTH_BURST.limit({ key: `inbox|${ip}` })).success) return json({ error: 'Too many tries. Wait a minute.' }, 429);
  }
  if (!(await allowed(request, env))) return json({ error: 'Not allowed.' }, 401);
  if (request.method === 'GET') {
    const s = url.searchParams.get('status') || 'open';
    const rows = await store(env).list(['open', 'done', 'all'].includes(s) ? s : 'open', Number(url.searchParams.get('since')) || 0);
    return json({ messages: rows.map((r) => ({ ...r, at: new Date(r.at).toISOString() })) });
  }
  if (request.method !== 'POST') return json({ error: 'Use GET or POST.' }, 405);
  let b: { id?: unknown; status?: unknown; delete?: unknown };
  try { b = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  if (!Number.isInteger(b?.id)) return json({ error: 'Which message?' }, 400);
  const id = b.id as number;
  if (b.delete === true) return json({ ok: await store(env).remove(id) });
  if (b.status !== 'open' && b.status !== 'done') return json({ error: 'status must be open or done.' }, 400);
  return json({ ok: await store(env).mark(id, b.status) });
}

const plain = (html: string) => html.replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ').replace(/<(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

/** Email to support@papacode.dev (its Email Routing rule sends it to this Worker): save a copy, then forward it. */
export async function handleSupportEmail(message: ForwardableEmailMessage, env: SupportEnv) {
  // Without an inbox the message would be lost: throwing makes the sender's server try again later.
  if (!env.SUPPORT_TO) throw new Error('SUPPORT_TO is not set');
  try {
    const mail = await PostalMime.parse(message.raw);
    const files = mail.attachments.map((a) => a.filename || a.mimeType).join(', ');
    const body = (mail.text || plain(mail.html || '')).trim().slice(0, 8000);
    await saveCopy(env, {
      via: 'email', kind: 'email', subject: (mail.subject || '(no subject)').slice(0, 200), text: body + (files ? `\n[Attachments: ${files.slice(0, 300)}]` : ''),
      email: (mail.replyTo?.[0]?.address || mail.from?.address || message.from).slice(0, 200), page: '', step: '', order: '', key: mail.messageId?.slice(0, 300),
    });
  } catch (err) { console.log('support: email not readable', String(err)); }
  await message.forward(env.SUPPORT_TO);
}
