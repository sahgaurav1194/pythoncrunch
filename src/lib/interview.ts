// Interview Questions section data, from src/generated/interview/all.json (written by scripts/interview.py).
import all from '../generated/interview/all.json';
import { course } from '../courses';

export interface IQ { id: string; q: string; level: string; round: string; hint: string; seen: string[]; answer: string; lesson: { href: string; title: string } | null; quiz: { q: string; options: string[]; correct: number } }
export interface Role { key: string; slug: string; name: string; course: string; blurb: string; sources: { code: string; name: string; url: string }[]; questions: IQ[] }

export const ROLES = all as Role[];
export const roleColor = (r: Role) => course(r.course)?.color ?? 'var(--panel)';
export const roleCourse = (r: Role) => course(r.course);

/** URL slug of a question: its words, cut to ~70 chars, unique within its role. */
const qslug = (q: string) => {
  const w = q.toLowerCase().replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return w.length <= 70 ? w : w.slice(0, 70).replace(/-[^-]*$/, '');
};
const slugs = new Map<string, string>();
for (const r of ROLES) {
  const seen = new Set<string>();
  for (const q of r.questions) {
    let s = qslug(q.q) || q.id, k = 2;
    while (seen.has(s)) s = `${qslug(q.q)}-${k++}`;
    seen.add(s); slugs.set(q.id, s);
  }
}
/** Path of a question's own page. */
export const qHref = (r: Role, q: IQ) => `/interview-questions/${r.slug}/${slugs.get(q.id)}/`;
export const qSlug = (q: IQ) => slugs.get(q.id)!;
