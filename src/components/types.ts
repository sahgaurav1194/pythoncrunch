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
/** Pictures for the frames. Recorded (public/visualize/pics.py): at[i] lists the views frame i shows. */
export interface ViewPic { views: import('./Picture').View[]; at: number[][] }
/** Drawn by hand (scripts/pypics.py): at[i] is the beat frame i shows. */
export interface ScenePic { scene: import('./course-types').DiagramStep['scene']; beats: import('./course-types').DFrame[]; at: number[] }
export type FramePic = ViewPic | ScenePic;
export interface Step {
  title: string;
  code: string;
  explain: { beginner: string; interview: string; hinglish?: string };
  takeaway: string;
  takeawayHi?: string; // Hinglish takeaway (src/lib/hinglish.ts)
  interview: { q: string; a: string };
  focus?: number[];
  frames: Frame[];
  pic?: FramePic;
}
export interface Lesson {
  slug: string; part: number; order: number; title: string; summary: string; minutes: number;
  steps: Step[];
}
