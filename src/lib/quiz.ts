// End-of-part quizzes (/<course>/quiz/<part>/), built at build time from content that already exists:
// - each lesson's interview question, with its answer mixed among answers from other lessons of the course
// - multiple-choice questions from the Interview Questions section that link a lesson in this part
// Deterministic (hash-seeded), so the same build always makes the same quiz.
import type { Course } from '../courses';
import { fullLessons, partName, md } from './sheets';
import { ROLES } from './interview';

export interface QuizQ { q: string; options: string[]; correct: number; from: { href: string; title: string } }
export interface PartQuiz { part: number; title: string; qs: QuizQ[] }

export { hash } from './hash';
import { hash } from './hash';
const MAX_LESSON_QS = 8, MAX_BANK_QS = 2;

/** `n` items spread evenly over `xs`. */
const spread = <T,>(xs: T[], n: number) => (xs.length <= n ? xs : Array.from({ length: n }, (_, i) => xs[Math.floor((i * xs.length) / n)]));

export function partQuizzes(c: Course): PartQuiz[] {
  const lessons = fullLessons(c);
  const parts = [...new Set(lessons.map((l) => l.part))];
  const pool = lessons.flatMap((l) => l.steps.map((s) => ({ slug: l.slug, part: l.part, a: s.interview.a })));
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
      const options = [...wrong.slice(0, at), s.interview.a, ...wrong.slice(at)].map(md);
      return { q: md(s.interview.q), options, correct: at, from: { href: `/${c.key}/${l.slug}/`, title: l.title } };
    });
    const hrefs = new Map(inPart.map((l) => [`/${c.key}/${l.slug}/`, l.title]));
    const bank = ROLES.flatMap((r) => r.questions).filter((q) => q.lesson && hrefs.has(q.lesson.href));
    const seen = new Set<string>();
    for (const q of bank.sort((x, y) => hash(x.id) - hash(y.id))) {
      if (qs.length >= MAX_LESSON_QS + MAX_BANK_QS || seen.has(q.quiz.q)) continue;
      seen.add(q.quiz.q);
      qs.push({ q: q.quiz.q, options: q.quiz.options, correct: q.quiz.correct, from: q.lesson! });
    }
    return { part: p, title: partName(c, p), qs };
  });
}
