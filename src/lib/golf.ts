// Gradient Descent Golf physics: each shot is 12 steps of gradient descent (with optional momentum)
// on a 1-D loss curve. Kept apart from the component so it can be tested without a browser.
export interface Hole {
  name: string; f: (x: number) => number; lo: number; hi: number; start: number; par: number;
  tol: number; momentum: boolean; tip: string; lesson: string;
}
export const STEPS = 12;

export const HOLES: Hole[] = [
  { name: 'The gentle bowl', f: (x) => 0.5 * x * x, lo: -6, hi: 6, start: -5, par: 2, tol: 0.35, momentum: false, lesson: '/machine-learning/gradient-descent-animated/',
    tip: 'A smooth bowl. Each step moves by learning rate × slope, and the slope shrinks near the bottom, so steps shrink too.' },
  { name: 'The steep canyon', f: (x) => 3 * x * x, lo: -4, hi: 4, start: 3.5, par: 2, tol: 0.25, momentum: false, lesson: '/machine-learning/gradient-descent-animated/',
    tip: 'Steep walls mean big slopes. The same learning rate that was fine on hole 1 now jumps over the valley and can blow up.' },
  { name: 'The flat meadow', f: (x) => 0.05 * x * x, lo: -10, hi: 10, start: -9, par: 2, tol: 0.5, momentum: false, lesson: '/machine-learning/gradient-descent-animated/',
    tip: 'Almost flat. Tiny slopes need a big learning rate, or the ball barely moves. This is why one learning rate rarely fits every problem.' },
  { name: 'The false valley', f: (x) => 0.12 * (x - 2) ** 2 + 2.2 * Math.exp(-((x + 1.5) ** 2) / 0.9), lo: -8, hi: 7, start: -7, par: 3, tol: 0.45, momentum: true, lesson: '/machine-learning/optimizers-sgd-adam/',
    tip: 'A bump hides a small dip (a local minimum). Plain steps settle in it. Momentum keeps some speed from earlier steps, so the ball can roll over the bump.' },
  { name: 'The washboard', f: (x) => 0.08 * x * x + 0.55 * (1 - Math.cos(3 * x)), lo: -9, hi: 9, start: -8, par: 3, tol: 0.4, momentum: true, lesson: '/machine-learning/optimizers-sgd-adam/',
    tip: 'Ripples everywhere: lots of small local minima, like a noisy loss surface. Momentum smooths the ride toward the real bottom.' },
  { name: 'The plateau and the pit', f: (x) => 4 * (1 - Math.exp(-(x * x) / 8)), lo: -9, hi: 9, start: -6.5, par: 3, tol: 0.3, momentum: true, lesson: '/machine-learning/debug-a-model-that-wont-learn/',
    tip: 'Far away the ground is flat (vanishing gradient), near the pit it is steep. Start with a big learning rate, then go small: that is a learning-rate schedule.' },
];

export const slope = (h: Hole, x: number) => (h.f(x + 1e-4) - h.f(x - 1e-4)) / 2e-4;

/** The lowest point, found on a fine grid. */
export function bottom(h: Hole): number {
  let best = h.lo, y = Infinity;
  for (let i = 0; i <= 6000; i++) { const x = h.lo + ((h.hi - h.lo) * i) / 6000; const v = h.f(x); if (v < y) { y = v; best = x; } }
  return best;
}

/** One shot: the ball positions after each step. Stops early if it leaves the course. */
export function shoot(h: Hole, x0: number, lr: number, beta: number): { path: number[]; out: boolean } {
  const path = [x0];
  let x = x0, v = 0;
  for (let i = 0; i < STEPS; i++) {
    v = beta * v - lr * slope(h, x);
    x += v;
    if (!Number.isFinite(x) || x < h.lo || x > h.hi) return { path, out: true };
    path.push(x);
  }
  return { path, out: false };
}
