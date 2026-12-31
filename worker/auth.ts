// Optional PapaCode accounts: "Continue with Google" and an emailed sign-in link (no passwords).
// Everything lives in one SQLite Durable Object (Accounts), like the Ask PapaCode counters, so a deploy
// needs no database to be created first. Routes (all under /api, see worker/index.ts):
//   GET  /api/me                      who is signed in + which sign-in methods are set up
//   GET  /api/auth/google?next=/path  start Google sign-in (OAuth code flow with PKCE)
//   GET  /api/auth/google/callback    Google sends the learner back here
//   POST /api/auth/email              { email, next } -> emails a one-time link (15 minutes)
//   GET  /api/auth/email/verify?t=    a page with a "Sign in" button (mail scanners only GET)
//   POST /api/auth/email/verify       uses the link, signs in
//   POST /api/auth/signout
//   GET  /api/sync / PUT /api/sync    the learner's saved progress (a map of localStorage values)
//   POST /api/account/delete          deletes the account, its sessions and its saved progress
//   GET  /api/challenge?day=N         Daily 5 leaderboard (top 20 + your rank); POST { day, picks, ms } adds your
//                                     first try of the day, graded here from /daily/set/<k>.json (signed in only)
// Secrets/vars (Cloudflare dashboard -> Worker -> Settings -> Variables and Secrets):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET  Google sign-in (off until both are set)
//   RESEND_API_KEY, AUTH_EMAIL_FROM         email links via resend.com (off until the key is set)
// Cookies: pc_sid (HttpOnly session token; only its SHA-256 is stored) and pc_in=1 (readable, so pages
// can tell "signed in" without a request). Both last 90 days.
import { DurableObject } from 'cloudflare:workers';

export interface AuthEnv {
  ACCOUNTS: DurableObjectNamespace<Accounts>;
  AUTH_BURST?: RateLimit;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
  AUTH_DEV?: string; // local tests only: return the email link in the response instead of sending it
}

export type User = { id: string; email: string; name: string; picture: string };

const DAY = 86_400_000;
const SESSION_MS = 90 * DAY;
const LINK_MS = 15 * 60_000;
const MAX_DATA = 300_000; // bytes of saved progress per learner

export class Accounts extends DurableObject<AuthEnv> {
  constructor(ctx: DurableObjectState, env: AuthEnv) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '',
      picture TEXT NOT NULL DEFAULT '', google_sub TEXT, created INTEGER NOT NULL, seen INTEGER NOT NULL)`);
    sql.exec('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY, email TEXT NOT NULL, next TEXT NOT NULL, expires INTEGER NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS data (user_id TEXT PRIMARY KEY, json TEXT NOT NULL, updated INTEGER NOT NULL)');
    sql.exec(`CREATE TABLE IF NOT EXISTS challenge (day INTEGER NOT NULL, user_id TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL,
      ms INTEGER NOT NULL, PRIMARY KEY (day, user_id))`);
  }

  private user(where: string, ...args: unknown[]): User | null {
    return this.ctx.storage.sql.exec<User>(`SELECT id, email, name, picture FROM users WHERE ${where}`, ...args).toArray()[0] || null;
  }

  /** Finds the account for this email (or Google id) or creates it. Google fills in name and picture. */
  upsertUser(p: { email: string; name?: string; picture?: string; googleSub?: string }): User {
    const now = Date.now();
    const email = p.email.toLowerCase();
    const found = (p.googleSub && this.user('google_sub = ?', p.googleSub)) || this.user('email = ?', email);
    if (found) {
      this.ctx.storage.sql.exec(
        `UPDATE users SET seen = ?, google_sub = COALESCE(?, google_sub),
         name = CASE WHEN ? <> '' THEN ? ELSE name END, picture = CASE WHEN ? <> '' THEN ? ELSE picture END WHERE id = ?`,
        now, p.googleSub ?? null, p.name || '', p.name || '', p.picture || '', p.picture || '', found.id,
      );
      return this.user('id = ?', found.id)!;
    }
    const id = crypto.randomUUID();
    const name = p.name || email.split('@')[0];
    this.ctx.storage.sql.exec('INSERT INTO users (id, email, name, picture, google_sub, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, email, name, p.picture || '', p.googleSub ?? null, now, now);
    return this.user('id = ?', id)!;
  }

  /** Accounts made since `since` (for the totals on /numbers/). */
  joinedSince(since: number): number {
    return this.ctx.storage.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM users WHERE created >= ?', since).one().n;
  }

  createSession(hash: string, userId: string) {
    const now = Date.now();
    this.ctx.storage.sql.exec('DELETE FROM sessions WHERE expires < ?', now);
    this.ctx.storage.sql.exec('INSERT INTO sessions (id, user_id, expires) VALUES (?, ?, ?)', hash, userId, now + SESSION_MS);
  }

  userBySession(hash: string): User | null {
    return this.user('id = (SELECT user_id FROM sessions WHERE id = ? AND expires > ?)', hash, Date.now());
  }

  deleteSession(hash: string) {
    this.ctx.storage.sql.exec('DELETE FROM sessions WHERE id = ?', hash);
  }

  /** Stores a sign-in link. At most 5 links per email address per hour. */
  saveLink(hash: string, email: string, next: string): boolean {
    const now = Date.now();
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM links WHERE expires < ?', now - 45 * 60_000); // kept an extra 45 min only for the count
    const recent = sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM links WHERE email = ? AND expires > ?', email, now + LINK_MS - 3_600_000).one().n;
    if (recent >= 5) return false;
    sql.exec('INSERT INTO links (id, email, next, expires) VALUES (?, ?, ?, ?)', hash, email, next, now + LINK_MS);
    return true;
  }

  /** Uses a link once. Used links stay (expired) so the hourly count still sees them. */
  takeLink(hash: string): { email: string; next: string } | null {
    const row = this.ctx.storage.sql.exec<{ email: string; next: string }>('SELECT email, next FROM links WHERE id = ? AND expires > ?', hash, Date.now()).toArray()[0];
    if (!row) return null;
    this.ctx.storage.sql.exec('UPDATE links SET expires = ? WHERE id = ?', Date.now() - 1, hash);
    return row;
  }

  getData(userId: string): { data: Record<string, string>; updated: number } {
    const row = this.ctx.storage.sql.exec<{ json: string; updated: number }>('SELECT json, updated FROM data WHERE user_id = ?', userId).toArray()[0];
    return row ? { data: JSON.parse(row.json), updated: row.updated } : { data: {}, updated: 0 };
  }

  putData(userId: string, json: string): number {
    const now = Date.now();
    this.ctx.storage.sql.exec('INSERT INTO data (user_id, json, updated) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, updated = excluded.updated', userId, json, now);
    return now;
  }

  /** Daily 5: keeps only the first try of the day; old days are dropped after 30 days. */
  addScore(day: number, userId: string, name: string, score: number, ms: number) {
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM challenge WHERE day < ?', day - 30);
    sql.exec('INSERT OR IGNORE INTO challenge (day, user_id, name, score, ms) VALUES (?, ?, ?, ?, ?)', day, userId, name, score, ms);
  }

  board(day: number, userId: string) {
    const sql = this.ctx.storage.sql;
    const top = sql.exec<{ name: string; score: number; ms: number; user_id: string }>(
      'SELECT name, score, ms, user_id FROM challenge WHERE day = ? ORDER BY score DESC, ms ASC LIMIT 20', day).toArray()
      .map((r) => ({ name: r.name, score: r.score, ms: r.ms, me: r.user_id === userId }));
    const players = sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM challenge WHERE day = ?', day).one().n;
    const mine = userId ? sql.exec<{ score: number; ms: number }>('SELECT score, ms FROM challenge WHERE day = ? AND user_id = ?', day, userId).toArray()[0] : undefined;
    const rank = mine ? sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM challenge WHERE day = ? AND (score > ? OR (score = ? AND ms < ?))',
      day, mine.score, mine.score, mine.ms).one().n + 1 : 0;
    return { top, players, me: mine ? { ...mine, rank } : null };
  }

  deleteUser(userId: string) {
    const sql = this.ctx.storage.sql;
    sql.exec('DELETE FROM challenge WHERE user_id = ?', userId);
    const email = this.user('id = ?', userId)?.email;
    sql.exec('DELETE FROM sessions WHERE user_id = ?', userId);
    sql.exec('DELETE FROM data WHERE user_id = ?', userId);
    if (email) sql.exec('DELETE FROM links WHERE email = ?', email);
    sql.exec('DELETE FROM users WHERE id = ?', userId);
  }
}

// ---------- helpers ----------

const accounts = (env: AuthEnv) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('accounts'));
export const signups = (env: AuthEnv, since: number) => accounts(env).joinedSince(since);

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(text: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

const json = (body: unknown, status = 200, cookies: string[] = []) => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
};

const redirect = (to: string, cookies: string[] = [], status = 302) => {
  const h = new Headers({ location: to, 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status, headers: h });
};

function cookie(request: Request, name: string): string {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : '';
}

const secure = (request: Request) => (new URL(request.url).protocol === 'https:' ? '; Secure' : '');
const sessionCookies = (request: Request, sid: string) => [
  `pc_sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure(request)}`,
  `pc_in=1; Path=/; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure(request)}`,
];
const clearCookies = (request: Request) => [
  `pc_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(request)}`,
  `pc_in=; Path=/; SameSite=Lax; Max-Age=0${secure(request)}`,
];

/** Only same-site paths, so a sign-in link can't bounce learners to another site. */
export function safeNext(next: unknown): string {
  const s = typeof next === 'string' ? next.trim() : '';
  if (!s.startsWith('/') || s.startsWith('//') || s.startsWith('/\\') || s.length > 300 || /[\u0000-\u001f]/.test(s)) return '/';
  // Server routes only: /api/<lesson>/ pages belong to the API course.
  return /^\/api\/(ask|me|sync|challenge|auth|account|cert|support|count)(\/|\?|#|$)/.test(s) ? '/' : s;
}

export function sameSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  } catch { return false; }
}

async function burst(request: Request, env: AuthEnv) {
  if (!env.AUTH_BURST) return true;
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  return (await env.AUTH_BURST.limit({ key: await sha256(`auth|${ip}`) })).success;
}

export async function currentUser(request: Request, env: AuthEnv): Promise<{ user: User | null; hash: string }> {
  const sid = cookie(request, 'pc_sid');
  if (!sid) return { user: null, hash: '' };
  const hash = await sha256(sid);
  return { user: await accounts(env).userBySession(hash), hash };
}

async function signIn(request: Request, env: AuthEnv, user: User, next: string) {
  const sid = token();
  await accounts(env).createSession(await sha256(sid), user.id);
  const sep = next.includes('?') ? '&' : '?';
  const [path, hash = ''] = next.split('#');
  return redirect(`${path}${sep}signedin=1${hash ? `#${hash}` : ''}`, sessionCookies(request, sid), 303);
}

const publicUser = (u: User) => ({ name: u.name, email: u.email, picture: u.picture });

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function page(title: string, body: string) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} · PapaCode</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f1e6;color:#1d1a16;font:16px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
.box{background:#fffaf0;border:2px solid #1d1a16;border-radius:14px;box-shadow:4px 4px 0 #1d1a16;padding:28px;max-width:420px;margin:16px}
h1{font-size:22px;margin:0 0 10px}button{font:700 16px inherit;font-family:inherit;background:#ffd43b;border:2px solid #1d1a16;border-radius:999px;padding:10px 22px;cursor:pointer;box-shadow:2px 2px 0 #1d1a16}
a{color:#3061a8}</style></head><body><div class="box">${body}</div></body></html>`,
  { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'same-origin' } });
}

// ---------- Google ----------

async function googleStart(request: Request, env: AuthEnv, url: URL) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return redirect('/account/?error=setup');
  const state = token(16), verifier = token(48);
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const next = safeNext(url.searchParams.get('next'));
  const q = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${url.origin}/api/auth/google/callback`, response_type: 'code',
    scope: 'openid email profile', state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
  });
  const c = `pc_oauth=${encodeURIComponent(`${state}|${verifier}|${next}`)}; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=600${secure(request)}`;
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`, [c]);
}

async function googleCallback(request: Request, env: AuthEnv, url: URL) {
  const [state, verifier, nextRaw] = cookie(request, 'pc_oauth').split('|');
  const clear = `pc_oauth=; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=0${secure(request)}`;
  const fail = (why: string) => redirect(`/account/?error=${why}`, [clear]);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return fail('setup');
  if (url.searchParams.get('error')) return fail('cancelled');
  if (!state || state !== url.searchParams.get('state') || !url.searchParams.get('code')) return fail('google');
  if (!(await burst(request, env))) return fail('busy');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: url.searchParams.get('code')!, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`, grant_type: 'authorization_code', code_verifier: verifier,
    }),
  });
  if (!res.ok) { console.log('google token failed', res.status, await res.text()); return fail('google'); }
  const { id_token } = await res.json<{ id_token?: string }>();
  // The ID token came straight from Google's token endpoint over TLS, so its claims can be read without
  // checking the signature (Google's OpenID Connect docs); we still check who it was issued for.
  let claims: { iss?: string; aud?: string; sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string; exp?: number };
  try {
    const part = (id_token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (ch) => ch.charCodeAt(0))));
  } catch { return fail('google'); }
  if (claims.aud !== env.GOOGLE_CLIENT_ID || !['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss || '')
    || !claims.sub || !claims.email || claims.email_verified !== true || (claims.exp || 0) * 1000 < Date.now()) return fail('google');

  const user = await accounts(env).upsertUser({
    email: claims.email, googleSub: claims.sub, name: (claims.name || '').slice(0, 80),
    picture: (claims.picture || '').startsWith('https://') ? claims.picture!.slice(0, 400) : '',
  });
  const resp = await signIn(request, env, user, safeNext(nextRaw));
  resp.headers.append('set-cookie', clear);
  return resp;
}

// ---------- email link ----------

const EMAIL_RE = /^[^\s@<>()",;:]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,}$/i;

async function emailStart(request: Request, env: AuthEnv) {
  if (!env.RESEND_API_KEY && !env.AUTH_DEV) return json({ error: 'Email sign-in is not set up yet.' }, 503);
  let body: { email?: unknown; next?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email)) return json({ error: 'Please type a valid email address.' }, 400);
  if (!(await burst(request, env))) return json({ error: 'Too many tries. Wait a minute and try again.' }, 429);

  const t = token();
  if (!(await accounts(env).saveLink(await sha256(t), email, safeNext(body.next)))) {
    return json({ error: 'We sent several links to this address already. Check your inbox (and spam), or try again in an hour.' }, 429);
  }
  const link = `${new URL(request.url).origin}/api/auth/email/verify?t=${t}`;
  if (env.AUTH_DEV) return json({ ok: true, devLink: link });

  const text = `Tap this link to sign in to PapaCode:\n\n${link}\n\nIt works once and expires in 15 minutes. If you didn't ask for it, you can ignore this email.`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1d1a16">
<p>Tap the button to sign in to <b>PapaCode</b>.</p>
<p><a href="${link}" style="display:inline-block;background:#ffd43b;color:#1d1a16;border:2px solid #1d1a16;border-radius:999px;padding:10px 22px;font-weight:bold;text-decoration:none">Sign in to PapaCode</a></p>
<p style="font-size:13px;color:#6b6257">It works once and expires in 15 minutes. If you didn't ask for it, you can ignore this email.</p></div>`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.AUTH_EMAIL_FROM || 'PapaCode <login@papacode.dev>', to: [email], subject: 'Your PapaCode sign-in link', text, html }),
  });
  if (!res.ok) {
    console.log('email send failed', res.status, await res.text());
    return json({ error: 'We could not send the email just now. Please try again in a little while.' }, 502);
  }
  return json({ ok: true });
}

function emailLanding(url: URL) {
  const t = url.searchParams.get('t') || '';
  if (!/^[\w-]{20,80}$/.test(t)) return page('Link not valid', '<h1>That link is not valid</h1><p><a href="/account/">Get a new sign-in link</a></p>');
  return page('Sign in', `<h1>Sign in to PapaCode</h1><p>Tap the button to finish signing in on this device.</p>
<form method="post" action="/api/auth/email/verify"><input type="hidden" name="t" value="${esc(t)}"><button type="submit">Sign in</button></form>`);
}

async function emailVerify(request: Request, env: AuthEnv) {
  const form = await request.formData().catch(() => null);
  const t = String(form?.get('t') || '');
  const link = /^[\w-]{20,80}$/.test(t) ? await accounts(env).takeLink(await sha256(t)) : null;
  if (!link) return page('Link expired', '<h1>That link has expired or was already used</h1><p>Links work once, for 15 minutes.</p><p><a href="/account/">Get a new sign-in link</a></p>');
  const user = await accounts(env).upsertUser({ email: link.email });
  return signIn(request, env, user, link.next);
}

// ---------- router ----------

// ---------- Daily 5 leaderboard ----------

/** Shown on the board: first name and last initial, never the email. */
export const boardName = (u: User) => {
  const name = u.name.trim() === u.email.split('@')[0] ? '' : u.name.trim(); // email sign-ups start with the email's name part: keep it private
  const [first = '', ...rest] = name.split(/\s+/);
  const last = rest.length ? ` ${rest[rest.length - 1][0]}.` : '';
  return (first ? first.slice(0, 16) + last : 'Learner ' + u.id.slice(0, 3).toUpperCase());
};

async function challenge(request: Request, env: AuthEnv & { ASSETS?: Fetcher }, url: URL): Promise<Response> {
  const today = Math.floor(Date.now() / DAY); // UTC; learners play by their local date, so allow a day either side
  const { user } = await currentUser(request, env);
  if (request.method === 'GET') {
    const day = Number(url.searchParams.get('day'));
    if (!Number.isInteger(day) || Math.abs(day - today) > 2) return json({ error: 'Bad day.' }, 400);
    return json(await accounts(env).board(day, user?.id || ''));
  }
  if (request.method !== 'POST') return json({ error: 'Use GET or POST.' }, 405);
  if (!user) return json({ error: 'Sign in to join the leaderboard.' }, 401);
  let body: { day?: unknown; picks?: unknown; ms?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const day = Number(body.day), ms = Math.round(Number(body.ms));
  const picks = Array.isArray(body.picks) ? body.picks.slice(0, 5) : [];
  if (!Number.isInteger(day) || Math.abs(day - today) > 1 || !(ms >= 3000 && ms <= 300_000) || picks.length !== 5) return json({ error: 'Bad request.' }, 400);
  if (!env.ASSETS) return json({ error: 'Not available.' }, 503);
  const get = (path: string) => env.ASSETS!.fetch(new Request(new URL(path, url))).then((r) => r.json()) as Promise<unknown>;
  const meta = await get('/daily/meta.json') as { sets: number };
  const set = await get(`/daily/set/${day % meta.sets}.json`) as { correct: number }[];
  const score = set.reduce((n, q, k) => n + (picks[k] === q.correct ? 1 : 0), 0);
  await accounts(env).addScore(day, user.id, boardName(user), score, ms);
  return json({ ok: true, graded: score, ...(await accounts(env).board(day, user.id)) });
}

export async function handleAuth(request: Request, env: AuthEnv, url: URL): Promise<Response | null> {
  const p = url.pathname, m = request.method;
  if (m !== 'GET' && !sameSite(request)) return json({ error: 'Not allowed.' }, 403);

  if (p === '/api/me' && m === 'GET') {
    const { user } = await currentUser(request, env);
    const methods = { google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), email: !!(env.RESEND_API_KEY || env.AUTH_DEV) };
    return json({ user: user && publicUser(user), ...methods }, 200, !user && cookie(request, 'pc_in') ? clearCookies(request) : []);
  }
  if (p === '/api/auth/google' && m === 'GET') return googleStart(request, env, url);
  if (p === '/api/auth/google/callback' && m === 'GET') return googleCallback(request, env, url);
  if (p === '/api/auth/email' && m === 'POST') return emailStart(request, env);
  if (p === '/api/auth/email/verify') return m === 'POST' ? emailVerify(request, env) : emailLanding(url);
  if (p === '/api/auth/signout' && m === 'POST') {
    const { hash } = await currentUser(request, env);
    if (hash) await accounts(env).deleteSession(hash);
    return json({ ok: true }, 200, clearCookies(request));
  }

  if (p === '/api/challenge') return challenge(request, env, url);

  if (p === '/api/sync' || p === '/api/account/delete') {
    const { user } = await currentUser(request, env);
    if (!user) return json({ error: 'Please sign in again.' }, 401, clearCookies(request));
    if (p === '/api/account/delete' && m === 'POST') {
      await accounts(env).deleteUser(user.id);
      return json({ ok: true }, 200, clearCookies(request));
    }
    if (m === 'GET') return json({ user: publicUser(user), ...(await accounts(env).getData(user.id)) });
    if (m === 'PUT') {
      const raw = await request.text();
      if (raw.length > MAX_DATA) return json({ error: 'Too much data.' }, 413);
      let data: unknown;
      try { data = JSON.parse(raw).data; } catch { return json({ error: 'Bad request.' }, 400); }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'Bad request.' }, 400);
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
        if (/^pc-[\w:./-]{1,120}$/.test(k) && typeof v === 'string') clean[k] = v;
      }
      return json({ ok: true, updated: await accounts(env).putData(user.id, JSON.stringify(clean)) });
    }
  }
  return null;
}
