// Free preview, then save your progress. Learners who aren't signed in can watch the whole first part of
// every course (at least its first FREE_LESSONS lessons). Lesson pages in that free range carry a hidden
// [data-free] tag (see freeSlugs below). Past it, a "Save your progress" card asks them to sign up.
// Steps watched under the old 5-step preview (localStorage 'pc-gate': { course: ['slug:step', ...] }) stay open.
// The gate is client-side only: lesson pages are still full HTML for search engines, and it switches itself
// off when sign-in isn't set up yet or the learner is offline (src/lib/account.ts sets sessionStorage 'pc-gate-off').
// Kept tiny on purpose: every lesson player imports it. The sign-in UI itself is lazy (account.ts).
export const FREE_LESSONS = 3;
const KEY = 'pc-gate';

export const signedIn = () => /(?:^|;\s*)pc_in=1/.test(document.cookie);
export const gateOff = () => { try { return sessionStorage.getItem('pc-gate-off') === '1'; } catch { return false; } };

/** Build time: slugs of a course's free lessons (all of part 0, and never fewer than FREE_LESSONS). */
export function freeSlugs(index: { slug: string; part: number }[]): Set<string> {
  const first = index.filter((l) => l.part === index[0]?.part);
  return new Set((first.length >= FREE_LESSONS ? first : index.slice(0, FREE_LESSONS)).map((l) => l.slug));
}

/** True when step `id` ('slug:index') of `course` may be shown. `free` = the page is in the free range. */
export function gateAllows(course: string, id: string, free: boolean): boolean {
  if (free || signedIn() || gateOff()) return true;
  try {
    const g = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    return Array.isArray(g[course]) && g[course].includes(id);
  } catch { return true; } // private mode: don't trap the learner
}
