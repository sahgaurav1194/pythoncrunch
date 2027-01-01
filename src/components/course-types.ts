// Shapes of src/generated/<course>/<slug>.json for the non-Python courses (written by scripts/courses.py).
export interface StepText {
  title: string;
  explain: { beginner: string; interview: string; hinglish?: string };
  takeaway: string;
  takeawayHi?: string; // Hinglish takeaway (src/lib/hinglish.ts)
  interview: { q: string; a: string };
  more?: { h: string; t: string; code?: string }[]; // "In detail" notes under the picture
}

// ---- SQL ----
export type Cell = string | number | null;
export interface Table { name: string; cols: string[]; rows: Cell[][] }
export interface Result { cols: string[]; rows: Cell[][]; total: number }
export interface SqlFrame {
  label: string | null;          // clause stage label, null for a real statement
  lines: number[];
  tables: Table[];
  result: Result | null;
  error?: string;
  changed?: Record<string, number[]>;
  groups?: number[];             // GROUP BY stage: which group each row is in
}
export interface SqlStep extends StepText { sql: string; frames: SqlFrame[] }

// ---- Diagram courses ----
export type Tone = 'plain' | 'blue' | 'sage' | 'lav' | 'peach' | 'yellow' | 'red' | 'ink';
export interface El {
  id: string;
  type: 'box' | 'edge' | 'chip' | 'text' | 'bars' | 'plot' | 'grid' | 'doc' | 'zone' | 'arrow';
  hidden?: boolean;
  x?: number; y?: number; w?: number; h?: number;
  label?: string; sub?: string; tone?: Tone; shape?: 'rect' | 'db' | 'user' | 'queue' | 'pill' | 'circle';
  value?: string; text?: string; size?: number; dim?: boolean; down?: boolean; anchor?: 'start' | 'middle';
  // edge
  bg?: boolean; // drawn behind the arrows
  from?: string; to?: string; dash?: boolean; both?: boolean;
  // bars
  items?: [string, number][]; max?: number; fmt?: string;
  // plot
  xr?: [number, number]; yr?: [number, number]; xlabel?: string; ylabel?: string;
  points?: [number, number, number?][]; lines?: [number, number, number, number, number?][] | string[]; curve?: [number, number][];
  marks?: [number, number, string][];
  // grid
  rows?: string[]; cols?: string[]; values?: number[][]; /** highlighted cells of a grid: [row, column] */ lit?: [number, number][]; cell?: number;
  // doc (src/components/DiagramParts.tsx): a window with lines of text; `on` = marked lines, `n` = lines shown
  kind?: 'term' | 'file' | 'page' | 'diff'; on?: number[]; n?: number; state?: string;
  // doc and box: where it flies in from when it appears; a new `v` makes it fly in again
  fly?: [number, number]; v?: number;
  // arrow: a free arrow from x,y to x2,y2
  x2?: number; y2?: number;
}
export interface DFrame { say: string; set?: Record<string, Partial<El>>; hot?: string[] }
export interface DiagramStep extends StepText { scene: { w?: number; h?: number; els: El[] }; frames: DFrame[] }

export interface CourseLesson<S> {
  slug: string; part: number; order: number; title: string; summary: string; minutes: number;
  kind: 'sql' | 'diagram' | 'code'; steps: S[];
}
export interface IndexEntry { slug: string; part: number; order: number; title: string; summary: string; minutes: number }

// ---- Code courses (Scikit-learn, PyTorch, Keras, Hugging Face, ML Coding) ----
export interface CodeVar { n: string; t: string; v: string; ch: boolean }
export interface CodeFrame { lines: number[]; say: string; out: string; vars: CodeVar[]; error?: boolean; fig?: string }
export interface CodeStep extends StepText { code: string; frames: CodeFrame[]; pic?: import('./Picture').Pic }
