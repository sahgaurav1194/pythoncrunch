// Key-step counts: how many chapters are started and finished, how many people start or finish their first one, and how
// many sign up, open the payment page and pay. Only daily totals: no visitor id, IP address, cookie or page history.
//   POST /api/count { e: 'start' | 'finish', c: '<course>', first?: true }   sent by src/lib/count.ts
//   GET  /api/count?days=30   the totals for /numbers/. Only for the owner: signed in with the SUPPORT_TO address, or
//                             "Authorization: Bearer <SUPPORT_READ_KEY>".
// Sign-ups and paid orders are counted from their own tables; checkouts are added by worker/index.ts.
import { DurableObject } from 'cloudflare:workers';
import { COURSES } from '../src/courses';
import { signups, currentUser, type AuthEnv } from './auth';
import { paidOrders, type CertEnv } from './certs';
import { allowed } from './inbox';
import type { SupportEnv } from './support';

export interface CountEnv extends AuthEnv, CertEnv, SupportEnv { COUNTS: DurableObjectNamespace<Counts>; AUTH_BURST?: RateLimit }
type Row = { day: string; event: string; course: string; n: number };

const KEYS = new Set(COURSES.map((c) => c.key));
export const IST = 5.5 * 3_600_000; // days run midnight to midnight in India
const today = (back = 0) => new Date(Date.now() + IST - back * 86_400_000).toISOString().slice(0, 10);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export class Counts extends DurableObject<CountEnv> {
  constructor(ctx: DurableObjectState, env: CountEnv) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, event TEXT NOT NULL, course TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, event, course))');
  }

  add(day: string, events: [event: string, course: string][]) {
    for (const [event, course] of events) {
      this.ctx.storage.sql.exec('INSERT INTO counts (day, event, course, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, event, course) DO UPDATE SET n = n + 1', day, event, course);
    }
  }

  since(day: string): Row[] {
    return this.ctx.storage.sql.exec<Row>('SELECT day, event, course, n FROM counts WHERE day >= ? ORDER BY day', day).toArray();
  }
}

const store = (env: CountEnv) => env.COUNTS.get(env.COUNTS.idFromName('counts'));

/** Adds one to today's total. Never throws: a missed count must not break the page or the payment. */
export async function count(env: CountEnv, ...events: [event: string, course: string][]) {
  try { await store(env).add(today(), events); } catch (err) { console.log('count: not saved', String(err)); }
}

export async function handleCount(request: Request, env: CountEnv, url: URL): Promise<Response> {
  if (request.method === 'POST') {
    if (Number(request.headers.get('content-length') || 0) > 500) return json({ error: 'Too long.' }, 413);
    // The rate limiter sees the address for a minute; it is not saved.
    if (env.AUTH_BURST && !(await env.AUTH_BURST.limit({ key: `count|${request.headers.get('cf-connecting-ip') || 'local'}` })).success) return json({ ok: false }, 429);
    let b: { e?: unknown; c?: unknown; first?: unknown } | null;
    try { b = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
    if ((b?.e !== 'start' && b?.e !== 'finish') || typeof b.c !== 'string' || !KEYS.has(b.c)) return json({ error: 'Bad request.' }, 400);
    await count(env, [b.e, b.c], ...(b.first === true ? [[`first-${b.e}`, ''] as [string, string]] : []));
    return json({ ok: true });
  }
  if (request.method !== 'GET') return json({ error: 'Use GET or POST.' }, 405);
  const owner = (env.SUPPORT_TO || '').trim().toLowerCase();
  const mine = !!owner && (await currentUser(request, env)).user?.email.toLowerCase() === owner;
  if (!mine && !(await allowed(request, env))) return json({ error: 'Not allowed.' }, 401);
  const days = Math.min(366, Math.max(1, Math.floor(Number(url.searchParams.get('days')) || 30)));
  const from = today(days - 1), ms = Date.parse(from) - IST;
  const [rows, joined, paid] = await Promise.all([store(env).since(from), signups(env, ms), paidOrders(env, ms)]);
  const total = (e: string) => rows.reduce((n, r) => n + (r.event === e ? r.n : 0), 0);
  const course = (e: string) => Object.fromEntries([...rows.filter((r) => r.event === e).reduce((m, r) => m.set(r.course, (m.get(r.course) || 0) + r.n), new Map<string, number>())]);
  return json({
    days, from,
    totals: { firstStart: total('first-start'), start: total('start'), firstFinish: total('first-finish'), finish: total('finish'), signup: joined, checkout: total('checkout'), paid: paid.orders, rupees: paid.rupees },
    courses: { start: course('start'), finish: course('finish') },
  });
}
