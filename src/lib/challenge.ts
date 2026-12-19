// "Daily 5": five A-D interview questions a day, five minutes, Wordle-style share grid, streak and a
// leaderboard for signed-in learners. Sets are the interview-question bank in a fixed hash-shuffled order
// (a different order from the hub's question of the day), five per set; day N plays set N % SETS.length.
// Served as /daily/set/<k>.json (+ /daily/meta.json); the Worker re-grades leaderboard entries from those files.
import { ROLES, qHref } from './interview';
import { hash } from './hash';
import { dayNo } from './daily';

export interface CQ { q: string; options: string[]; correct: number; href: string; role: string }
const ALL: CQ[] = ROLES.flatMap((r) => r.questions.map((q) => ({ r, q })))
  .sort((a, b) => hash('daily5' + a.q.id) - hash('daily5' + b.q.id))
  .map(({ r, q }) => ({ q: q.quiz.q, options: q.quiz.options, correct: q.quiz.correct, href: qHref(r, q), role: r.name }));
export const SETS: CQ[][] = Array.from({ length: Math.floor(ALL.length / 5) }, (_, k) => ALL.slice(k * 5, k * 5 + 5));
/** Day number of challenge #1 (2026-12-19). */
export const EPOCH = dayNo(new Date(2026, 11, 19));
