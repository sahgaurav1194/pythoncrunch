// Data for the per-course cheat sheets (/<course>/cheat-sheet/): every lesson's takeaways, grouped by part.
import type { Lesson } from '../components/types';
import pyIndex from '../generated/index.json';
import { PARTS } from '../parts';
import { COURSES, type Course } from '../courses';
import { levelOf, partNo } from './levels';
import { courseIndex, courseLessons } from './catalog';

const py = import.meta.glob<{ default: Lesson }>('../generated/*.json', { eager: true });
export interface SheetLesson { slug: string; title: string; takeaways: string[]; q: string }
export interface SheetPart { part: number; level: string; title: string; lessons: SheetLesson[] }

const uniq = (xs: string[]) => [...new Set(xs)];
export const sheetCourses = () => COURSES.filter((c) => c.status === 'live');

/** Every lesson of a course with its steps, in reading order. */
export function fullLessons(c: Course): Lesson[] {
  const python = c.key === 'python';
  const order = python ? pyIndex : courseIndex(c.key);
  const full = python
    ? Object.values(py).map((m) => m.default).filter((l) => l?.steps)
    : (courseLessons(c.key) as unknown as Lesson[]);
  const by = new Map(full.map((l) => [l.slug, l]));
  return order.map((e) => by.get(e.slug)).filter((l): l is Lesson => !!l);
}
/** Name of part `p` of a course. */
export const partName = (c: Course, p: number) => (c.key === 'python' ? PARTS[p] : c.outline[p]?.title) ?? '';

export function sheet(c: Course): SheetPart[] {
  const python = c.key === 'python';
  const order = python ? pyIndex : courseIndex(c.key);
  const by = new Map(fullLessons(c).map((l) => [l.slug, l]));
  const parts = new Map<number, SheetLesson[]>();
  for (const e of order) {
    const l = by.get(e.slug);
    if (!l) continue;
    const list = parts.get(e.part) ?? [];
    list.push({ slug: l.slug, title: l.title, takeaways: uniq(l.steps.map((s) => s.takeaway)), q: l.steps[l.steps.length - 1]?.interview?.q ?? '' });
    parts.set(e.part, list);
  }
  return [...parts].map(([p, lessons]) => ({ part: p, level: levelOf(c.key, p).name, title: `Part ${partNo(c.key, p)} · ${python ? PARTS[p] : c.outline[p]?.title ?? ''}`, lessons }));
}

/** `code` spans to <code>, everything else escaped. */
export const md = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').split('`').map((x, i) => (i % 2 ? `<code>${x}</code>` : x)).join('');

/** Share cards: one per part of each live course, up to 5 takeaways (first takeaway of each lesson). */
export interface ShareCard { course: Course; part: number; title: string; points: string[]; lessons: number }
export function shareCards(): ShareCard[] {
  return sheetCourses().flatMap((c) => sheet(c).map((p) => (
    { course: c, part: p.part, title: partName(c, p.part), points: p.lessons.slice(0, 5).map((l) => l.takeaways[0]).filter(Boolean), lessons: p.lessons.length }
  ))).filter((x) => x.points.length >= 2);
}
export const cardSrc = (x: ShareCard, thumb = false) => `/cards/${x.course.key}/${x.part}${thumb ? '-thumb' : ''}.png`;
