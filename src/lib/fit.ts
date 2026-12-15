// Bias-Variance Dial: polynomial least squares on small seeded datasets. Kept apart from the
// component so the rounds can be tested without a browser.
export interface Round { title: string; f: (x: number) => number; n: number; noise: number; seed: number; tip: string }
export const MAX_DEG = 10;
export const TEST_N = 60;

export const ROUNDS: Round[] = [
  { title: 'A straight line, a bit noisy', f: (x) => 0.8 * x + 0.2, n: 14, noise: 0.15, seed: 11, tip: 'The real pattern is simple. Extra wiggle only chases noise.' },
  { title: 'A gentle wave', f: (x) => Math.sin(2.5 * x), n: 18, noise: 0.1, seed: 23, tip: 'Too straight misses the bend (high bias). Too wiggly memorises the dots (high variance).' },
  { title: 'Only 6 points', f: (x) => x * x - 0.3, n: 6, noise: 0.12, seed: 5, tip: 'With 6 points, a degree-5 curve passes through every one, with zero training error and wild in between.' },
  { title: 'Plenty of data', f: (x) => Math.sin(3 * x) + 0.3 * x, n: 80, noise: 0.1, seed: 37, tip: 'More data makes a flexible model safer: it is harder to memorise 80 points than 8.' },
  { title: 'Mostly noise', f: (x) => 0.4 * x, n: 20, noise: 0.5, seed: 41, tip: 'When noise dominates, the simplest model wins. Complexity has nothing real to learn.' },
  { title: 'A sharp step', f: (x) => Math.tanh(6 * x), n: 50, noise: 0.06, seed: 59, tip: 'A sharp change needs a flexible curve, and this much data can support one.' },
];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

export function points(r: Round, n: number, seed: number): [number, number][] {
  const u = rng(seed);
  return Array.from({ length: n }, () => {
    const x = u() * 2 - 1;
    const g = Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u());
    return [x, r.f(x) + r.noise * g] as [number, number];
  }).sort((a, b) => a[0] - b[0]);
}

/** Least-squares polynomial (tiny ridge so under-determined fits still solve). Returns coefficients c0..cd. */
export function polyfit(pts: [number, number][], d: number): number[] {
  const m = d + 1;
  const A = Array.from({ length: m }, () => new Array(m + 1).fill(0));
  for (const [x, y] of pts) {
    const p = Array.from({ length: m }, (_, k) => x ** k);
    for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) A[i][j] += p[i] * p[j]; A[i][m] += p[i] * y; }
  }
  for (let i = 0; i < m; i++) A[i][i] += 1e-9;
  for (let c = 0; c < m; c++) {
    let piv = c;
    for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < m; r++) {
      if (r === c || !A[c][c]) continue;
      const k = A[r][c] / A[c][c];
      for (let j = c; j <= m; j++) A[r][j] -= k * A[c][j];
    }
  }
  return A.map((row, i) => (row[i] ? row[m] / row[i] : 0));
}

export const evalPoly = (c: number[], x: number) => c.reduce((s, v, k) => s + v * x ** k, 0);
export const mse = (c: number[], pts: [number, number][]) => pts.reduce((s, [x, y]) => s + (evalPoly(c, x) - y) ** 2, 0) / pts.length;

/** Train and test error for every degree 0..MAX_DEG. */
export function curve(r: Round) {
  const train = points(r, r.n, r.seed), test = points(r, TEST_N, r.seed + 1000);
  // Score against the true curve (no noise), so luck in the test noise can't pick the winner.
  const truth = Array.from({ length: 201 }, (_, i) => { const x = -1 + i / 100; return [x, r.f(x)] as [number, number]; });
  const rows = Array.from({ length: MAX_DEG + 1 }, (_, d) => { const c = polyfit(train, d); return { d, c, train: mse(c, train), test: mse(c, test), truth: mse(c, truth) }; });
  const best = rows.reduce((a, b) => (b.truth < a.truth ? b : a));
  return { train, test, rows, best };
}

/** A pick counts if its error against the true curve is close to the best degree's. */
export const goodPick = (rows: { truth: number }[], best: { truth: number }, d: number) => rows[d].truth <= Math.max(best.truth * 2, best.truth + 0.006);
