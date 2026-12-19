// Practice exercises by place, from src/generated/practice/*.json (written by scripts/practice.py).
import iq from '../generated/practice/iq.json';
import python from '../generated/practice/python.json';
import sql from '../generated/practice/sql.json';
import lessons from '../generated/practice/lessons.json';
import type { Exercise } from '../components/Practice';

const IQ = iq as unknown as Record<string, Exercise>;
const LESSONS: Record<string, Record<string, Exercise>> = {
  ...(lessons as unknown as Record<string, Record<string, Exercise>>),
  python: python as unknown as Record<string, Exercise>, sql: sql as unknown as Record<string, Exercise>,
};

/** The exercise for an interview question id (e.g. data-analyst-30), if any. */
export const iqPractice = (id: string): Exercise | undefined => IQ[id];
/** The exercise at the end of a lesson (Python, SQL or a code course such as pandas or DSA), if any. */
export const lessonPractice = (course: string, slug: string): Exercise | undefined => LESSONS[course]?.[slug];
export const practiceCount = () => Object.values(LESSONS).reduce((n, c) => n + Object.keys(c).length, Object.keys(IQ).length);
