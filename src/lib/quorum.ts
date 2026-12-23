// Quorum Quest: pick how many replicas must confirm a write (W) and answer a read (R).
// The game checks each round's rules and that the choice is the best one allowed.
export interface Round { title: string; n: number; story: string; strong: boolean; downW?: number; downR?: number; best: 'reads' | 'writes' | 'both'; why: string }
export const ROUNDS: Round[] = [
  { title: 'Fresh reads, fast reads', n: 3, strong: true, best: 'reads', story: 'Every read must see the latest write. Reads happen 100× more than writes, so make reads as cheap as possible.',
    why: 'R + W > N makes every read set overlap every write set. With R = 1, writes must reach all 3 (W = 3).' },
  { title: 'Survive a dead node', n: 3, strong: true, downW: 1, downR: 1, best: 'reads', story: 'Still strongly consistent, but reads and writes must keep working with 1 of 3 nodes down.',
    why: 'W = 3 fails when a node is down. W = 2, R = 2 overlaps (2 + 2 > 3) and tolerates one failure on both sides.' },
  { title: 'Five nodes, two can fail', n: 5, strong: true, downW: 2, downR: 2, best: 'both', story: 'Five replicas. Reads and writes must both survive 2 dead nodes, and stay consistent.',
    why: 'W ≤ 3 and R ≤ 3 to survive 2 failures, and R + W > 5 for consistency: W = 3, R = 3, the majority quorum.' },
  { title: 'Likes counter', n: 3, strong: false, best: 'both', story: 'A like counter. Being a little stale is fine. Make reads and writes as fast as possible.',
    why: 'If stale reads are OK, W = 1, R = 1 is fastest. You trade consistency for latency (the PACELC "else" side).' },
  { title: 'Write-heavy logging', n: 5, strong: true, best: 'writes', story: 'A log store with heavy writes and rare reads. Reads must be fresh. Make writes as cheap as possible.',
    why: 'W = 1 needs R = 5 so every read touches the one node that has the write. Cheap writes, expensive reads.' },
  { title: 'Fast reads, one node may fail on writes', n: 5, strong: true, downW: 1, best: 'reads', story: 'Five replicas. Writes must survive 1 dead node. Reads must be fresh and as cheap as possible.',
    why: 'Writes surviving one failure means W ≤ 4. Then R + W > 5 gives R = 2 as the cheapest fresh read.' },
];

export function rules(r: Round, w: number, rd: number): string[] {
  const bad: string[] = [];
  if (r.strong && rd + w <= r.n) bad.push(`R + W = ${rd + w} is not more than N = ${r.n}, so a read can miss the newest write.`);
  if (r.downW && w > r.n - r.downW) bad.push(`With ${r.downW} node${r.downW > 1 ? 's' : ''} down only ${r.n - r.downW} can confirm a write, but W = ${w}.`);
  if (r.downR && rd > r.n - r.downR) bad.push(`With ${r.downR} node${r.downR > 1 ? 's' : ''} down only ${r.n - r.downR} can answer a read, but R = ${rd}.`);
  return bad;
}

const cost = (r: Round, w: number, rd: number) => (r.best === 'reads' ? [rd, w] : r.best === 'writes' ? [w, rd] : [rd + w, Math.max(rd, w)]);
const less = (a: number[], b: number[]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

/** The best allowed (W, R): lowest cost for the round's goal. */
export function best(r: Round): { w: number; r: number } {
  let b = { w: r.n, r: r.n };
  for (let w = 1; w <= r.n; w++) for (let rd = 1; rd <= r.n; rd++) if (!rules(r, w, rd).length && less(cost(r, w, rd), cost(r, b.w, b.r))) b = { w, r: rd };
  return b;
}
