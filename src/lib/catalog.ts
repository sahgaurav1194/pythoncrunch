// Lessons of the non-Python courses, from src/generated/<course>/ (written by scripts/courses.py).
import type { CourseLesson, IndexEntry } from '../components/course-types';

const files = import.meta.glob<{ default: unknown }>('../generated/*/*.json', { eager: true });
const at = (path: string) => path.split('/').slice(-2) as [string, string];

/** Lesson list of a course in reading order (empty if the course has no lessons yet). */
export function courseIndex(key: string): IndexEntry[] {
  const hit = Object.entries(files).find(([p]) => at(p)[0] === key && at(p)[1] === 'index.json');
  return (hit?.[1].default as IndexEntry[] | undefined) ?? [];
}

/** Every lesson of a course, for getStaticPaths. */
export function courseLessons(key: string): CourseLesson<unknown>[] {
  return Object.entries(files)
    .filter(([p]) => at(p)[0] === key && at(p)[1] !== 'index.json')
    .map(([, m]) => m.default as CourseLesson<unknown>);
}
