// Shapes of src/generated/<slug>.json (written by scripts/trace.py).
export type Ref = string;
// `more`: items left out of a big container (visualizer only)
export interface HeapObj { type: string; value?: string; items?: Ref[]; entries?: [Ref, Ref][]; more?: number }
export interface StackFrame { name: string; vars: { name: string; ref: Ref }[] }
export interface Frame {
  line: number | null;
  event: 'line' | 'return' | 'end' | 'error'; // 'error': the visualizer's last frame when code raised or ran too long
  stack: StackFrame[];
  heap: Record<Ref, HeapObj>;
  stdout: string;
  error?: string;
}
export interface Step {
  title: string;
  code: string;
  explain: { beginner: string; interview: string; hinglish?: string };
  takeaway: string;
  takeawayHi?: string; // Hinglish takeaway (src/lib/hinglish.ts)
  interview: { q: string; a: string };
  focus?: number[];
  frames: Frame[];
}
export interface Lesson {
  slug: string; part: number; order: number; title: string; summary: string; minutes: number;
  steps: Step[];
}
