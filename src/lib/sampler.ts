// Sampler Slots: how temperature, top-k and top-p decide which next tokens can be picked.
export const PROMPT = 'The cat sat on the';
export const TOKENS: [string, number][] = [['mat', 3.2], ['floor', 2.6], ['sofa', 2.3], ['roof', 1.4], ['moon', 0.2], ['piano', -0.5]];

export interface Round { title: string; temp: number; k?: number; p?: number; why: string }
export const ROUNDS: Round[] = [
  { title: 'Greedy decoding', temp: 0, why: 'Temperature 0 means greedy: always the single most likely token. Same input, same output, every time.' },
  { title: 'top-k = 3', temp: 1, k: 3, why: 'top-k keeps the k most likely tokens and renormalises. Everything else gets zero chance.' },
  { title: 'top-p = 0.9', temp: 1, p: 0.9, why: 'top-p (nucleus) keeps the smallest set of top tokens whose probabilities add up to at least p.' },
  { title: 'Cool it down: T = 0.5, then top-p = 0.9', temp: 0.5, p: 0.9, why: 'Low temperature sharpens the distribution: the leader grabs more probability, so fewer tokens fit inside 0.9.' },
  { title: 'Heat it up: T = 2, then top-p = 0.9', temp: 2, p: 0.9, why: 'High temperature flattens the distribution, so it takes more tokens to reach 0.9. Output gets more varied (and riskier).' },
  { title: 'top-k = 4, then top-p = 0.75', temp: 1, k: 4, p: 0.75, why: 'Filters stack: top-k cuts to 4 first, the 4 are renormalised, then top-p keeps the top ones reaching 0.75.' },
];

export function softmax(logits: number[], t: number): number[] {
  if (t === 0) { const m = Math.max(...logits); return logits.map((l) => (l === m ? 1 : 0)); }
  const m = Math.max(...logits), e = logits.map((l) => Math.exp((l - m) / t)), s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

/** Final probabilities after temperature, top-k, then top-p (0 = can't be picked). */
export function sample(r: Round): { before: number[]; after: number[] } {
  const before = softmax(TOKENS.map((t) => t[1]), r.temp);
  let keep = before.map((p) => p > 0);
  const ranked = before.map((p, i) => [p, i] as [number, number]).sort((a, b) => b[0] - a[0]);
  if (r.k) ranked.slice(r.k).forEach(([, i]) => (keep[i] = false));
  if (r.p) {
    const tot = ranked.filter(([, i]) => keep[i]).reduce((s, [p]) => s + p, 0);
    let acc = 0;
    const next = before.map(() => false);
    for (const [p, i] of ranked) { if (!keep[i]) continue; next[i] = true; acc += p / tot; if (acc >= r.p - 1e-12) break; }
    keep = next;
  }
  const s = before.reduce((a, p, i) => a + (keep[i] ? p : 0), 0);
  return { before, after: before.map((p, i) => (keep[i] ? p / s : 0)) };
}
