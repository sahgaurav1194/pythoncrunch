// Threshold Tuner: one model's scores for 24 cases, and goals that each need a different threshold.
// Kept apart from the component so the best thresholds can be tested.
export interface Item { s: number; pos: boolean }
// Scores a model gave; pos = really positive. Overlapping on purpose, like a real model.
export const ITEMS: Item[] = [
  [0.04, 0], [0.09, 0], [0.12, 0], [0.18, 0], [0.21, 1], [0.25, 0], [0.31, 0], [0.34, 0], [0.38, 1], [0.42, 0], [0.46, 0], [0.5, 1],
  [0.53, 0], [0.57, 1], [0.61, 0], [0.64, 1], [0.68, 0], [0.72, 1], [0.76, 1], [0.8, 0], [0.84, 1], [0.88, 1], [0.93, 1], [0.97, 1],
].map(([s, p]) => ({ s, pos: !!p }));

export interface Counts { tp: number; fp: number; fn: number; tn: number }
export const counts = (t: number): Counts => {
  const c = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (const it of ITEMS) { const yes = it.s >= t; if (yes && it.pos) c.tp++; else if (yes) c.fp++; else if (it.pos) c.fn++; else c.tn++; }
  return c;
};
export const precision = (c: Counts) => (c.tp + c.fp ? c.tp / (c.tp + c.fp) : 1);
export const recall = (c: Counts) => c.tp / (c.tp + c.fn);
export const f1 = (c: Counts) => { const p = precision(c), r = recall(c); return p + r ? (2 * p * r) / (p + r) : 0; };

export interface Goal { title: string; story: string; score: (c: Counts) => number; lesson: string; why: string }
// score: higher is better; -Infinity = rule broken.
export const GOALS: Goal[] = [
  { title: 'Spam filter: never bin real mail', story: 'Positive = spam. Not one real email may be flagged (no false positives). Catch as much spam as you can.',
    score: (c) => (c.fp ? -Infinity : c.tp), lesson: '/machine-learning/accuracy-precision-recall-f1/',
    why: 'Precision first: only flag what you are sure of. The price is spam that slips through (false negatives).' },
  { title: 'Screening test: miss nobody', story: 'Positive = has the condition. Every real case must be flagged (no false negatives). Keep false alarms as few as you can.',
    score: (c) => (c.fn ? -Infinity : -c.fp), lesson: '/machine-learning/accuracy-precision-recall-f1/',
    why: 'Recall first: set the bar low enough to catch every case, and accept the false alarms. A follow-up test sorts them out.' },
  { title: 'Fraud: a miss costs double', story: 'A missed fraud costs $20, a false alarm costs $10 (a support call). Make the total cost as small as you can.',
    score: (c) => -(20 * c.fn + 10 * c.fp), lesson: '/machine-learning/pick-a-metric-for-the-problem/',
    why: 'When errors cost different amounts, pick the threshold by cost, not by accuracy. Pricier misses push the bar down, but not all the way: false alarms still cost something.' },
  { title: 'Balance both: best F1', story: 'No costs given. Find the threshold with the best F1 score (the balance of precision and recall).',
    score: (c) => f1(c), lesson: '/machine-learning/accuracy-precision-recall-f1/',
    why: 'F1 is high only when precision and recall are both decent, so the best threshold sits between the extremes.' },
  { title: 'Most right answers: accuracy', story: 'Every mistake counts the same. Get as many of the 24 right as you can.',
    score: (c) => c.tp + c.tn, lesson: '/machine-learning/accuracy-precision-recall-f1/',
    why: 'Accuracy treats both errors alike. Fine here, but misleading when one class is rare.' },
];

/** Thresholds worth trying: every score, plus one above the top. */
export const CUTS = [...ITEMS.map((i) => i.s), 1.01];
export const bestScore = (g: Goal) => Math.max(...CUTS.map((t) => g.score(counts(t))));
