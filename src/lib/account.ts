// Accounts on the page: the "Sign up / Sign in" sheet, the avatar menu, progress sync and the /account/ page.
// Loaded only when needed: a tap on "Sign in" or the avatar, the lesson gate, or (for signed-in learners)
// once after the page has loaded to sync progress. The API is worker/auth.ts.
//
// Sync: the learner's progress lives in localStorage as before. When signed in, those keys are merged with
// the copy saved in the account (numbers and best scores keep the higher value, lists are combined, ticks
// stay ticked) and the result is written to both sides. This runs on every page load and when the learner
// comes back to the tab; changes are pushed when the tab is hidden. The first sign-in merges whatever the
// browser already had into the new account, so nothing is lost.
import css from './account.css?inline';
import { signedIn } from './gate';

type Me = { user: { name: string; email: string; picture: string } | null; google: boolean; email: boolean };
type Data = Record<string, string>;

const SYNC_KEYS = ['pc-progress', 'pc-quiz', 'pc-games', 'pc-daily', 'pc-mock', 'pc-paths', 'pc-path-projects', 'pc-name', 'pc-gate', 'pc-plan', 'pc-projects', 'pc-goal', 'pc-predict-score', 'pc-check', 'pc-challenge', 'pc-certs'];
const SYNC_PREFIXES = ['pc-practice:', 'pc-iq:', 'pc-iq-mc:'];
const LAST = 'pc-sync'; // what we last saved to the account (to skip needless uploads)

declare global { interface Window { pcPaint?: () => void; pcHead?: () => void } }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

function addStyles() {
  if (document.getElementById('acct-css')) return;
  const s = document.createElement('style');
  s.id = 'acct-css'; s.textContent = css;
  document.head.append(s);
}

let meP: Promise<Me> | null = null;
export function me(fresh = false): Promise<Me> {
  if (!meP || fresh) {
    meP = fetch('/api/me', { credentials: 'same-origin' }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    meP.catch(() => { meP = null; });
  }
  return meP;
}

const authChanged = () => { window.pcHead?.(); window.dispatchEvent(new Event('pc-auth')); };

// ---------- merge ----------

type J = unknown;
const isObj = (v: J): v is Record<string, J> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Combines this browser's value (a) with the account's (b) so no progress is lost. */
export function mergeValue(a: J, b: J): J {
  if (a === undefined || a === null) return b;
  if (b === undefined || b === null) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (typeof a === 'boolean' && typeof b === 'boolean') return a || b;
  if (Array.isArray(a) && Array.isArray(b)) {
    const all = [...new Set([...b, ...a].map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x));
    return all.every((x) => typeof x === 'string') ? (all as string[]).sort() : all;
  }
  if (isObj(a) && isObj(b)) {
    if (typeof a.best === 'number' && typeof b.best === 'number') return a.best >= b.best ? a : b; // quiz and game bests
    if (typeof a.day === 'number' && typeof b.day === 'number') return a.day >= b.day ? a : b;     // daily question
    if (typeof a.made === 'number' && typeof b.made === 'number') return a.made >= b.made ? a : b; // job plan: newest wins
    const out: Record<string, J> = {};
    for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) out[k] = mergeValue(a[k], b[k]);
    if (typeof a.code === 'string') out.code = a.code; // practice code: keep what's in front of the learner
    return out;
  }
  if (typeof a === 'string' && typeof b === 'string' && /^\d+%/.test(a) && /^\d+%/.test(b)) return parseInt(a) >= parseInt(b) ? a : b; // mock bests
  return a;
}

export function mergeRaw(local: string | undefined, remote: string | undefined): string | undefined {
  if (local === undefined) return remote;
  if (remote === undefined || local === remote) return local;
  try { return JSON.stringify(mergeValue(JSON.parse(local), JSON.parse(remote))); } catch { return local; }
}

function collect(): Data {
  const out: Data = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (SYNC_KEYS.includes(k) || SYNC_PREFIXES.some((p) => k.startsWith(p))) out[k] = localStorage.getItem(k)!;
    }
  } catch {}
  return out;
}

const stable = (d: Data) => JSON.stringify(Object.keys(d).sort().map((k) => [k, d[k]]));

// ---------- sync ----------

let syncing: Promise<void> | null = null;

export function syncNow(): Promise<void> {
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  if (!signedIn()) return;
  const r = await fetch('/api/sync', { credentials: 'same-origin' }).catch(() => null);
  if (!r) return; // offline: try again later
  if (r.status === 401) { put('pc-user', null); put(LAST, null); authChanged(); return; }
  if (!r.ok) return;
  const { user, data } = (await r.json()) as { user: Me['user']; data: Data };
  put('pc-user', JSON.stringify(user));
  window.pcHead?.();
  const local = collect(), merged: Data = {};
  let changed = false;
  for (const k of new Set([...Object.keys(local), ...Object.keys(data || {})])) {
    const v = mergeRaw(local[k], data?.[k]);
    if (v === undefined) continue;
    merged[k] = v;
    if (v !== local[k]) { put(k, v); changed = true; }
  }
  const sig = stable(merged);
  if (sig !== stable(data || {})) await upload(merged);
  put(LAST, sig);
  if (changed) window.pcPaint?.();
}

async function upload(d: Data, keepalive = false) {
  const body = JSON.stringify({ data: d });
  if (keepalive && body.length > 60_000) return; // browsers cap keepalive bodies; the next page load syncs instead
  await fetch('/api/sync', { method: 'PUT', credentials: 'same-origin', keepalive, headers: { 'content-type': 'application/json' }, body }).catch(() => {});
}

let started = false;
/** Signed-in pages: sync now, again when the learner comes back, and push changes when the tab is hidden. */
export function startSync() {
  if (started) return;
  started = true;
  const u = new URL(location.href);
  if (u.searchParams.has('signedin')) {
    u.searchParams.delete('signedin');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    syncNow().then(() => toast(`Signed in ✓ Your progress is saved to your account.`));
  } else syncNow();
  document.addEventListener('visibilitychange', () => {
    if (!signedIn()) return;
    if (document.visibilityState === 'visible') { syncNow(); return; }
    const d = collect(), sig = stable(d);
    if (sig !== get(LAST)) { put(LAST, sig); upload(d, true); }
  });
}

function toast(text: string) {
  addStyles();
  const t = document.createElement('div');
  t.className = 'acct-toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

// ---------- sign-in sheet ----------

const GOOGLE_G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

let sheet: HTMLElement | null = null;

export async function openSignIn(opts: { gate?: boolean; focus?: 'email' } = {}) {
  addStyles();
  sheet?.remove();
  const next = location.pathname + location.search;
  sheet = document.createElement('div');
  sheet.className = 'acct-sheet';
  sheet.innerHTML = `<div class="acct-card" role="dialog" aria-modal="true" aria-labelledby="acct-t">
    <button type="button" class="acct-x" aria-label="Close">×</button>
    <h2 id="acct-t">${opts.gate ? 'Save your progress' : 'Sign up or sign in'}</h2>
    <p class="acct-lead">${opts.gate ? `You've finished the free chapters in this course. ` : ''}It's free. Your chapter progress, streak and scores are saved to your account and synced on every device.</p>
    <div class="acct-ways"><p class="acct-msg">Loading…</p></div>
    <p class="acct-small">New here? This creates your account. No password needed. <a href="/privacy/#accounts">Privacy</a></p>
  </div>`;
  document.body.append(sheet);
  const close = () => { sheet?.remove(); sheet = null; document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });
  sheet.querySelector<HTMLButtonElement>('.acct-x')!.onclick = close;
  (sheet.querySelector('.acct-x') as HTMLElement).focus();

  const ways = sheet.querySelector<HTMLElement>('.acct-ways')!;
  let m: Me;
  try { m = await me(); } catch { ways.innerHTML = '<p class="acct-msg">You seem to be offline. Connect to the internet to sign in.</p>'; return; }
  if (m.user && signedIn()) { close(); startSync(); return; }
  if (!m.google && !m.email) { ways.innerHTML = '<p class="acct-msg">Sign-in is coming soon. Keep learning for now!</p>'; return; }
  ways.innerHTML = `${m.google ? `<a class="acct-google" href="/api/auth/google?next=${encodeURIComponent(next)}">${GOOGLE_G}<span>Continue with Google</span></a>` : ''}
    ${m.google && m.email ? '<div class="acct-or"><span>or</span></div>' : ''}
    ${m.email ? `<form class="acct-email" novalidate>
      <label for="acct-mail">Email</label>
      <input id="acct-mail" type="email" name="email" required autocomplete="email" inputmode="email" placeholder="you@example.com" maxlength="200">
      <button type="submit">Email me a sign-in link</button>
    </form>` : ''}
    <p class="acct-msg" role="status" aria-live="polite"></p>`;
  const form = ways.querySelector<HTMLFormElement>('.acct-email');
  if (opts.focus === 'email') form?.querySelector('input')?.focus();
  const msg = ways.querySelector<HTMLElement>('.acct-msg')!;
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = (form.elements.namedItem('email') as HTMLInputElement).value.trim();
    const btn = form.querySelector('button')!;
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Please type a valid email address.'; return; }
    btn.disabled = true; msg.textContent = 'Sending…';
    try {
      const r = await fetch('/api/auth/email', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, next }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { msg.textContent = j.error || 'Something went wrong. Please try again.'; btn.disabled = false; return; }
      form.hidden = true;
      msg.innerHTML = `📬 Check your inbox at <b>${esc(email)}</b> and tap the link to sign in. It works once, for 15 minutes. (Not there? Check spam.)`
        + (j.devLink ? `<br><a class="acct-dev" href="${esc(j.devLink)}">Test link</a>` : '');
    } catch { msg.textContent = 'You seem to be offline. Please try again.'; btn.disabled = false; }
  });
}

/** Called by a lesson player when the free steps are used up. Opens the sheet, or lifts the gate when sign-in can't work. */
export async function gateCheck() {
  let m: Me | null = null;
  try { m = await me(); } catch {}
  if (!m || (!m.google && !m.email) || (m.user && signedIn())) {
    if (!(m?.user && signedIn())) try { sessionStorage.setItem('pc-gate-off', '1'); } catch {}
    authChanged();
    return;
  }
  if (!sheet) openSignIn({ gate: true });
}

// ---------- avatar menu, sign out, delete ----------

let menu: HTMLElement | null = null;

export function openMenu(btn: HTMLElement) {
  addStyles();
  if (menu) { menu.remove(); menu = null; btn.setAttribute('aria-expanded', 'false'); return; }
  let u: Me['user'] = null;
  try { u = JSON.parse(get('pc-user') || 'null'); } catch {}
  menu = document.createElement('div');
  menu.className = 'acct-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = `${u ? `<div class="acct-who"><b>${esc(u.name)}</b><span>${esc(u.email)}</span></div>` : ''}
    <a role="menuitem" href="/account/">My progress and account</a>
    <button role="menuitem" type="button" class="acct-out">Sign out</button>`;
  const r = btn.getBoundingClientRect();
  menu.style.top = `${r.bottom + window.scrollY + 8}px`;
  menu.style.right = `${Math.max(8, document.documentElement.clientWidth - r.right)}px`;
  document.body.append(menu);
  btn.setAttribute('aria-expanded', 'true');
  (menu.querySelector('a') as HTMLElement).focus();
  const done = () => { menu?.remove(); menu = null; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', away, true); document.removeEventListener('keydown', key); };
  const away = (e: Event) => { if (menu && !menu.contains(e.target as Node) && !btn.contains(e.target as Node)) done(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { done(); btn.focus(); } };
  setTimeout(() => document.addEventListener('click', away, true));
  document.addEventListener('keydown', key);
  menu.querySelector<HTMLButtonElement>('.acct-out')!.onclick = async () => { done(); await signOut(); };
}

/** Signs out here. Synced progress is cleared from this browser (it stays in the account). */
export async function signOut() {
  const d = collect(), sig = stable(d);
  if (sig !== get(LAST)) await upload(d);
  await fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  document.cookie = 'pc_in=; Path=/; Max-Age=0';
  for (const k of Object.keys(d)) if (k !== 'pc-gate') put(k, null);
  put('pc-user', null); put(LAST, null);
  location.reload();
}

export async function deleteAccount(): Promise<boolean> {
  const r = await fetch('/api/account/delete', { method: 'POST', credentials: 'same-origin' }).catch(() => null);
  if (!r?.ok) return false;
  document.cookie = 'pc_in=; Path=/; Max-Age=0';
  put('pc-user', null); put(LAST, null);
  return true;
}

// ---------- /account/ page ----------

const ERRORS: Record<string, string> = {
  setup: 'Sign-in is not set up yet. Please try again later.',
  cancelled: 'Sign-in was cancelled.',
  google: 'Google sign-in did not work. Please try again.',
  busy: 'Too many tries. Wait a minute and try again.',
};

export async function renderAccountPage(root: HTMLElement, courses: Record<string, string>) {
  addStyles();
  const err = new URL(location.href).searchParams.get('error');
  const signedOut = (note = '') => {
    root.innerHTML = `${note ? `<p class="acct-alert">${esc(note)}</p>` : ''}
      <p>An account is free. It saves your chapter progress, streak, quiz and game scores, practice code and certificates, and syncs them across your phone, laptop and the PapaCode app.</p>
      <p><button type="button" class="acct-cta">Sign up / Sign in</button></p>`;
    root.querySelector<HTMLButtonElement>('.acct-cta')!.onclick = () => openSignIn();
  };
  if (!signedIn()) return signedOut(err ? ERRORS[err] || ERRORS.google : '');
  await syncNow();
  let u: Me['user'] = null;
  try { u = JSON.parse(get('pc-user') || 'null'); } catch {}
  if (!u || !signedIn()) return signedOut();

  let p: { done?: Record<string, 1>; days?: string[] } = {};
  try { p = JSON.parse(get('pc-progress') || '{}'); } catch {}
  const per: Record<string, number> = {};
  for (const k of Object.keys(p.done || {})) { const c = k.split('/')[0]; per[c] = (per[c] || 0) + 1; }
  const quiz = Object.keys(JSON.parse(get('pc-quiz') || '{}')).length;
  const games = Object.keys(JSON.parse(get('pc-games') || '{}')).length;
  const total = Object.values(per).reduce((a, b) => a + b, 0);
  const rows = Object.entries(per).sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `<li><a href="/${esc(c)}/">${esc(courses[c] || c)}</a> <b>${n}</b> ${n === 1 ? 'chapter' : 'chapters'} done</li>`).join('');
  const initial = esc((u.name || u.email || '?').trim()[0]?.toUpperCase() || '?');

  root.innerHTML = `<div class="acct-profile">
      ${u.picture ? `<img src="${esc(u.picture)}" alt="" width="56" height="56" referrerpolicy="no-referrer">` : `<span class="acct-initial">${initial}</span>`}
      <div><b>${esc(u.name)}</b><span>${esc(u.email)}</span></div>
    </div>
    <h2>My progress</h2>
    <p>${total} ${total === 1 ? 'chapter' : 'chapters'} finished · ${(p.days || []).length} learning ${(p.days || []).length === 1 ? 'day' : 'days'} · ${quiz} ${quiz === 1 ? 'quiz' : 'quizzes'} taken · ${games} ${games === 1 ? 'game' : 'games'} played</p>
    ${rows ? `<ul class="acct-courses">${rows}</ul>` : '<p>No chapters finished yet. <a href="/">Pick a course</a> to start.</p>'}
    <p class="acct-small">Saved to your account and synced on every device where you sign in.</p>
    <p><button type="button" class="acct-cta acct-out">Sign out</button></p>
    <h2>Delete account</h2>
    <p>This deletes your account and the progress saved in it, for good. Progress in this browser stays until you clear it.</p>
    <p><button type="button" class="acct-danger">Delete my account</button></p>
    <p class="acct-msg" role="status" aria-live="polite"></p>`;
  root.querySelector<HTMLButtonElement>('.acct-out')!.onclick = () => signOut();
  const del = root.querySelector<HTMLButtonElement>('.acct-danger')!, msg = root.querySelector<HTMLElement>('.acct-msg')!;
  del.onclick = async () => {
    if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Yes, delete it for good'; msg.textContent = 'Tap again to confirm.'; return; }
    del.disabled = true;
    if (await deleteAccount()) { window.pcHead?.(); signedOut('Your account has been deleted.'); }
    else { msg.textContent = 'Could not delete just now. Please try again.'; del.disabled = false; }
  };
}
