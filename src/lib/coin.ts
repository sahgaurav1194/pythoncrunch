// Coin Court: exact two-sided binomial test for "is this coin fair?". Kept apart from the component
// so the verdicts can be tested.
export interface Round { title: string; n: number; k: number; alpha: number; story: string; why: string; lesson: string; ask?: string }
export const ROUNDS: Round[] = [
  { title: '7 heads in 10', n: 10, k: 7, alpha: 0.05, story: 'A friend flips their coin 10 times and gets 7 heads.', lesson: '/statistics/hypothesis-tests-and-p-values/',
    why: 'With only 10 flips, 7 or more heads (or tails) happens about 34% of the time with a fair coin. Not enough evidence.' },
  { title: '70 heads in 100', n: 100, k: 70, alpha: 0.05, story: 'Same 70%, but now 100 flips.', lesson: '/statistics/power-and-sample-size/',
    why: 'The same 70% is now overwhelming evidence. More data shrinks the noise, so the same effect becomes significant.' },
  { title: '15 heads in 20', n: 20, k: 15, alpha: 0.05, story: '20 flips, 15 heads.', lesson: '/statistics/hypothesis-tests-and-p-values/',
    why: 'p is about 0.041, just under 0.05, so you reject "fair" at the 5% level. Close calls like this are fragile.' },
  { title: '14 heads in 20', n: 20, k: 14, alpha: 0.05, story: '20 flips, 14 heads. One fewer than last time.', lesson: '/statistics/explain-a-p-value-to-a-manager/',
    why: 'One flip changes p from 0.041 to 0.115. A cut-off of 0.05 is a convention, not a law of nature.' },
  { title: '530 heads in 1,000', n: 1000, k: 530, alpha: 0.05, story: 'A casino tests a coin with 1,000 flips: 530 heads.', lesson: '/statistics/hypothesis-tests-and-p-values/',
    why: 'p is about 0.06: suggestive, but not below 0.05. "Not significant" means "not enough evidence", not "proven fair".' },
  { title: 'One of 20 coins', n: 20, k: 15, alpha: 0.05 / 20, story: 'You test 20 fair-looking coins and report the best one: 15 heads in 20. With 20 tests, Bonferroni says use α = 0.05 / 20 = 0.0025.', lesson: '/statistics/multiple-testing/',
    why: 'Run 20 tests and one will often look "significant" by luck. Correcting α for the number of tests stops that false alarm.' },
  { title: '5,150 heads in 10,000', n: 10000, k: 5150, alpha: 0.05, story: 'A huge test: 10,000 flips, 5,150 heads (51.5%).', lesson: '/statistics/explain-a-p-value-to-a-manager/',
    why: 'Significant (p ≈ 0.003), yet the coin is only 1.5 points off fair. With enough data, tiny effects become significant: always ask how big the effect is.' },
];

/** log of the Binomial(n, 0.5) probability of exactly k heads. */
export function logPmf(n: number, k: number): number {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s - n * Math.LN2;
}

/** Exact two-sided p-value: total probability of outcomes no more likely than the observed one. */
export function pValue(n: number, k: number): number {
  const lp = logPmf(n, k);
  let p = 0;
  for (let i = 0; i <= n; i++) { const l = logPmf(n, i); if (l <= lp + 1e-9) p += Math.exp(l); }
  return Math.min(1, p);
}
