// End-of-part quizzes (/<course>/quiz/<part>/), built at build time from content that already exists:
// - each lesson's interview question, with its answer mixed among answers from other lessons of the course
// - multiple-choice questions from the Interview Questions section that link a lesson in this part
// Deterministic (hash-seeded), so the same build always makes the same quiz.
import type { Course } from '../courses';
import { fullLessons, partName, md } from './sheets';
import { ROLES } from './interview';

/** "See your own mistake" for quizzes: which question an option really answers, and the lesson step that shows it. */
export interface Origin { q: string; href: string; title: string }
export interface QuizQ { q: string; options: string[]; correct: number; from: { href: string; title: string }; why: (Origin | null)[] }
export interface PartQuiz { part: number; title: string; qs: QuizQ[] }

export { hash } from './hash';
import { hash } from './hash';
const MAX_LESSON_QS = 8, MAX_BANK_QS = 2;

/** `n` items spread evenly over `xs`. */
const spread = <T,>(xs: T[], n: number) => (xs.length <= n ? xs : Array.from({ length: n }, (_, i) => xs[Math.floor((i * xs.length) / n)]));

const withQuiz = new Map<string, Set<number>>();
/** Parts of a course that have a quiz page (at least 3 questions); worked out once per course, as every lesson page asks. */
export function quizParts(c: Course): Set<number> {
  let s = withQuiz.get(c.key);
  if (!s) withQuiz.set(c.key, s = new Set(partQuizzes(c).filter((q) => q.qs.length >= 3).map((q) => q.part)));
  return s;
}

export function partQuizzes(c: Course): PartQuiz[] {
  const lessons = fullLessons(c);
  const parts = [...new Set(lessons.map((l) => l.part))];
  const pool = lessons.flatMap((l) => l.steps.map((s, i) => ({ slug: l.slug, part: l.part, a: s.interview.a, why: { q: md(s.interview.q), href: `/${c.key}/${l.slug}/#step-${i + 1}`, title: l.title } })));
  const origin = new Map([...pool].reverse().map((x) => [x.a, x.why])); // reversed: the first step with an answer wins
  return parts.map((p) => {
    const inPart = lessons.filter((l) => l.part === p);
    const qs: QuizQ[] = spread(inPart, MAX_LESSON_QS).map((l) => {
      const s = l.steps[l.steps.length - 1];
      const seed = hash(c.key + l.slug);
      // distractors: answers from other lessons, same part first, picked by hash so they are stable
      const others = pool.filter((x) => x.slug !== l.slug && x.a !== s.interview.a)
        .sort((x, y) => (+(x.part !== p) - +(y.part !== p)) || hash(seed + x.a) - hash(seed + y.a));
      const wrong = [...new Set(others.map((x) => x.a))].slice(0, 3);
      const at = seed % (wrong.length + 1);
      const picks = [...wrong.slice(0, at), s.interview.a, ...wrong.slice(at)];
      const own = { q: md(s.interview.q), href: `/${c.key}/${l.slug}/#step-${l.steps.length}`, title: l.title };
      const why = picks.map((a, i) => (i === at ? own : origin.get(a) ?? null));
      return { q: own.q, options: picks.map(md), correct: at, why, from: { href: `/${c.key}/${l.slug}/`, title: l.title } };
    });
    const hrefs = new Map(inPart.map((l) => [`/${c.key}/${l.slug}/`, l.title]));
    const bank = ROLES.flatMap((r) => r.questions).filter((q) => q.lesson && hrefs.has(q.lesson.href));
    const seen = new Set<string>();
    for (const q of bank.sort((x, y) => hash(x.id) - hash(y.id))) {
      if (qs.length >= MAX_LESSON_QS + MAX_BANK_QS || seen.has(q.quiz.q)) continue;
      seen.add(q.quiz.q);
      qs.push({ q: q.quiz.q, options: q.quiz.options, correct: q.quiz.correct, from: q.lesson!, why: q.quiz.options.map((_, i) => (i === q.quiz.correct ? { q: q.quiz.q, ...q.lesson! } : null)) });
    }
    return { part: p, title: partName(c, p), qs };
  });
}
