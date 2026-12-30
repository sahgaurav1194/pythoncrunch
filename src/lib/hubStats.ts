// Course numbers for the home page, /courses/ and /practice/.
import index from '../generated/index.json';
import { COURSES, type Course } from '../courses';
import { courseIndex } from './catalog';

export const lessonsOf = (c: Course): { slug: string; title: string; minutes: number }[] => (c.key === 'python' ? index : courseIndex(c.key));
export const lessonCount = (c: Course) => lessonsOf(c).length;
export const totalLessons = COURSES.reduce((n, c) => n + lessonCount(c), 0);
