// Lesson progress, "continue where you left off" and the daily streak. Browser only (localStorage), no login.
// Shape of localStorage 'pc-progress': { done: { '<course>/<slug>': 1 }, last: { path, title }, days: ['YYYY-MM-DD', ...],
//   fin: ['YYYY-MM-DD <course>/<slug>', ...] }  (fin = the day each lesson was first finished, for the weekly goal)
// The hub and course pages read the same key in tiny inline scripts (see Base.astro).
import { count } from './count';
const KEY = 'pc-progress';
interface P { done: Record<string, 1>; last?: { path: string; title: string }; days: string[]; fin?: string[] }

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function load(): P {
  try { const p = JSON.parse(localStorage.getItem(KEY) || '{}'); return { done: p.done || {}, last: p.last, days: p.days || [], fin: p.fin || [] }; } catch { return { done: {}, days: [] }; }
}
function save(p: P) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
const here = () => location.pathname.split('/').filter(Boolean).slice(0, 2).join('/');

/** Call when a lesson page opens: remembers it for "continue" and counts today toward the streak. */
export function visitLesson() {
  const p = load();
  p.last = { path: location.pathname, title: document.querySelector('h1')?.textContent?.trim() || document.title };
  const t = today();
  if (p.days[p.days.length - 1] !== t) p.days = [...p.days, t].slice(-400);
  save(p);
}

/** Call when the learner first moves forward in a lesson: counts a started chapter (once per visit, not for finished ones). */
export function startLesson() {
  const k = here(), done = load().done;
  if (done[k]) return;
  let first = false;
  try {
    if (sessionStorage.getItem('pc-started:' + k)) return;
    sessionStorage.setItem('pc-started:' + k, '1');
    first = !localStorage.getItem('pc-first') && !Object.keys(done).length;
    localStorage.setItem('pc-first', '1');
  } catch {}
  count('start', k.split('/')[0], first);
}

/** Call when the learner reaches the last step of a lesson. */
export function finishLesson() {
  const p = load(), k = here();
  if (!p.done[k]) count('finish', k.split('/')[0], !Object.keys(p.done).length);
  if (!p.done[k]) p.fin = [...(p.fin || []), `${today()} ${k}`].slice(-1000);
  p.done[k] = 1;
  save(p);
}
