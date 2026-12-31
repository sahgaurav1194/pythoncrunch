// Course numbers for the home page, /courses/ and /practice/.
import index from '../generated/index.json';
import { COURSES, type Course } from '../courses';
import { courseIndex } from './catalog';
import { lessonPractice } from './practice';

export const lessonsOf = (c: Course): { slug: string; title: string; minutes: number }[] => (c.key === 'python' ? index : courseIndex(c.key));
export const lessonCount = (c: Course) => lessonsOf(c).length;
/** Total watching time, in whole hours. */
export const courseHours = (c: Course) => Math.max(1, Math.round(lessonsOf(c).reduce((n, l) => n + l.minutes, 0) / 60));
export const totalLessons = COURSES.reduce((n, c) => n + lessonCount(c), 0);
/** Courses that have coding exercises, with the chapters they belong to. */
export const exerciseSets = COURSES.map((c) => ({ c, items: lessonsOf(c).filter((l) => lessonPractice(c.key, l.slug)) })).filter((s) => s.items.length);
export const exerciseCount = exerciseSets.reduce((n, s) => n + s.items.length, 0);
