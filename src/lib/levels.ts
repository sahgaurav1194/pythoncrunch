// Every course has three sections: Basic, Intermediate and Advanced. src/levels.json says which parts belong to
// each, in reading order; scripts/levels.py sorts the generated indexes the same way. A part keeps its own number
// in files, quiz and card URLs and saved progress; visitors see partNo(), its place in the reading order.
import LEVELS from '../levels.json';

export const LEVEL_INFO = [
  { id: 'basic', name: 'Basic', hue: 'green', blurb: 'Start here if the subject is new to you.', schema: 'Beginner' },
  { id: 'intermediate', name: 'Intermediate', hue: 'gold', blurb: 'You know the basics and want to use them on real work.', schema: 'Intermediate' },
  { id: 'advanced', name: 'Advanced', hue: 'pink', blurb: 'Deeper topics, harder cases and interview questions.', schema: 'Advanced' },
] as const;

const of = (key: string) => (LEVELS as Record<string, number[][]>)[key] ?? [];
/** 0 Basic, 1 Intermediate, 2 Advanced. */
export const levelAt = (key: string, part: number) => Math.max(0, of(key).findIndex((ps) => ps.includes(part)));
export const levelOf = (key: string, part: number) => LEVEL_INFO[levelAt(key, part)];
/** The part number visitors see (0 = first part read). */
export function partNo(key: string, part: number): number {
  const at = of(key).flat().indexOf(part);
  return at < 0 ? part : at;
}
