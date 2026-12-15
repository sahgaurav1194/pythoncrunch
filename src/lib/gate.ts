// Free preview, then sign in. Learners who aren't signed in can watch FREE_STEPS lesson steps per course
// (counted across all that course's lessons and visits, in localStorage 'pc-gate': { course: ['slug:step', ...] }).
// A step already watched can always be watched again. The gate is client-side only: lesson pages are
// still full HTML for search engines, and it switches itself off when sign-in isn't set up yet or the
// learner is offline (src/lib/account.ts sets sessionStorage 'pc-gate-off').
// Kept tiny on purpose: every lesson player imports it. The sign-in UI itself is lazy (account.ts).
export const FREE_STEPS = 5;
const KEY = 'pc-gate';

export const signedIn = () => /(?:^|;\s*)pc_in=1/.test(document.cookie);
export const gateOff = () => { try { return sessionStorage.getItem('pc-gate-off') === '1'; } catch { return false; } };

/** True when step `id` ('slug:index') of `course` may be shown; records it as watched. */
export function gateAllows(course: string, id: string): boolean {
  if (signedIn() || gateOff()) return true;
  let g: Record<string, string[]> = {};
  try { g = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  const seen = Array.isArray(g[course]) ? g[course] : [];
  if (seen.includes(id)) return true;
  if (seen.length >= FREE_STEPS) return false;
  g[course] = [...seen, id];
  try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { return true; } // private mode: don't trap the learner
  return true;
}
