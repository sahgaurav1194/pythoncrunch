// "Quick check" at the end of a lesson that has no hands-on exercise: 3 questions built at build time from the
// lesson itself. Each asks which takeaway goes with one of the lesson's steps; the wrong options are takeaways
// from other lessons in the same part (then the rest of the course), picked by hash so every build is the same.
import { course } from '../courses';
import { fullLessons, md } from './sheets';
import { hash } from './hash';
import type { Origin } from './quiz';

export interface CheckQ { q: string; options: string[]; correct: number; why: (Origin | null)[] }
const cache = new Map<string, ReturnType<typeof fullLessons>>();
const lessonsOf = (key: string) => { if (!cache.has(key)) cache.set(key, fullLessons(course(key))); return cache.get(key)!; };

export function lessonCheck(key: string, slug: string): CheckQ[] {
  const all = lessonsOf(key);
  const me = all.find((l) => l.slug === slug);
  if (!me || me.steps.length < 3) return [];
  const pool = all.filter((l) => l.slug !== slug).flatMap((l) => l.steps.map((s, i) => ({ part: l.part, t: s.takeaway, why: { q: `“${md(s.title)}”`, href: `/${key}/${l.slug}/#step-${i + 1}`, title: l.title } })));
  const origin = new Map([...pool].reverse().map((x) => [x.t, x.why]));
  const mine = new Set(me.steps.map((s) => s.takeaway));
  // three steps spread over the lesson: the first, the middle and the last
  const picks = [0, Math.floor((me.steps.length - 1) / 2), me.steps.length - 1];
  return picks.map((i) => {
    const s = me.steps[i], seed = hash(`${key}/${slug}/${i}`);
    const wrong = [...new Set(pool.filter((x) => !mine.has(x.t))
      .sort((x, y) => (+(x.part !== me.part) - +(y.part !== me.part)) || hash(seed + x.t) - hash(seed + y.t))
      .map((x) => x.t))].slice(0, 3);
    const at = seed % (wrong.length + 1);
    const picks = [...wrong.slice(0, at), s.takeaway, ...wrong.slice(at)];
    const why = picks.map((t, k) => (k === at ? { q: `“${md(s.title)}”`, href: `#step-${i + 1}`, title: me.title } : origin.get(t) ?? null));
    return { why, q: `Step ${i + 1}, “${md(s.title)}”: which takeaway goes with it?`, options: picks.map(md), correct: at };
  });
}
