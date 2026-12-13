// Shapes of src/generated/<slug>.json (written by scripts/trace.py).
export type Ref = string;
export interface HeapObj { type: string; value?: string; items?: Ref[]; entries?: [Ref, Ref][] }
export interface StackFrame { name: string; vars: { name: string; ref: Ref }[] }
export interface Frame {
  line: number | null;
  event: 'line' | 'return' | 'end';
  stack: StackFrame[];
  heap: Record<Ref, HeapObj>;
  stdout: string;
}
export interface Step {
  title: string;
  code: string;
  explain: { beginner: string; interview: string };
  takeaway: string;
  interview: { q: string; a: string };
  focus?: number[];
  frames: Frame[];
}
export interface Lesson {
  slug: string; part: number; order: number; title: string; summary: string; minutes: number;
  steps: Step[];
}
