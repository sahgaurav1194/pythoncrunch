// Question pool for the mock interviews (/interview-questions/mock/), fetched only when a mock starts.
// `a` (model-answer notes, plain text) is what the AI interviewer grades against.
import type { APIRoute } from 'astro';
import { ROLES, qHref, type Role } from '../../lib/interview';
export function getStaticPaths() { return ROLES.map((r) => ({ params: { role: r.slug }, props: { r } })); }
export const GET: APIRoute = ({ props }) => {
  const { r } = props as { r: Role };
  const qs = r.questions.map((q) => ({ t: q.q, q: q.quiz.q, o: q.quiz.options, c: q.quiz.correct, h: qHref(r, q), l: q.level,
    a: q.answer.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900) }));
  return new Response(JSON.stringify(qs), { headers: { 'Content-Type': 'application/json' } });
};
