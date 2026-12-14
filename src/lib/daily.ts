// Daily interview question: every question in a fixed, hash-shuffled order; day N (local date) shows item N % length.
// The hub renders the build day's question; its script fetches /daily/<i>.json when the visitor's day differs.
import { ROLES, qHref } from './interview';
import { hash } from './hash';

export interface Daily { i: number; q: string; options: string[]; correct: number; href: string; role: string; level: string }
export const DAILY: Daily[] = ROLES.flatMap((r) => r.questions.map((q) => ({ r, q })))
  .sort((a, b) => hash('daily' + a.q.id) - hash('daily' + b.q.id))
  .map(({ r, q }, i) => ({ i, q: q.quiz.q, options: q.quiz.options, correct: q.quiz.correct, href: qHref(r, q), role: r.name, level: q.level }));
/** Day number of a local calendar date (same formula runs in the browser). */
export const dayNo = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
