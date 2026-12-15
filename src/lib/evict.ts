// Evict!: cache eviction policies, simulated step by step. Kept apart from the component so the
// rounds can be tested.
export type Policy = 'LRU' | 'LFU' | 'FIFO';
export interface Round { policy: Policy; cap: number; reqs: string; title: string; why: string }
export interface Slot { key: string; inAt: number; usedAt: number; hits: number }

export const ROUNDS: Round[] = [
  { policy: 'LRU', cap: 3, reqs: 'ABCADBEA', title: 'Least recently used', why: 'LRU throws out the key that has gone longest without a request. Recent use is the bet on future use.' },
  { policy: 'FIFO', cap: 3, reqs: 'ABCADAEB', title: 'First in, first out', why: 'FIFO ignores hits completely: the oldest arrival leaves, even if it was just used.' },
  { policy: 'LFU', cap: 3, reqs: 'AABCBDAEC', title: 'Least frequently used', why: 'LFU keeps popular keys. A key with many hits survives even if it was not used lately (ties go to the least recent).' },
  { policy: 'LRU', cap: 3, reqs: 'ABCDABCD', title: 'LRU meets a loop', why: 'A loop one key bigger than the cache makes LRU evict exactly the key needed next: every request misses. That is why scans can trash an LRU cache.' },
  { policy: 'LFU', cap: 3, reqs: 'ABCABDCE', title: 'LFU with ties', why: 'When hit counts tie, LFU falls back to least recently used.' },
];

/** The key a policy evicts from a full cache. */
export function victim(p: Policy, slots: Slot[]): string {
  const by = (f: (s: Slot) => number[]) => [...slots].sort((a, b) => { const x = f(a), y = f(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; })[0].key;
  if (p === 'LRU') return by((s) => [s.usedAt]);
  if (p === 'FIFO') return by((s) => [s.inAt]);
  return by((s) => [s.hits, s.usedAt]);
}

/** Applies request t (0-based). Returns the new slots, whether it hit, and the evicted key if any. */
export function step(p: Policy, cap: number, slots: Slot[], key: string, t: number, evict?: string) {
  const hit = slots.find((s) => s.key === key);
  if (hit) return { slots: slots.map((s) => (s.key === key ? { ...s, usedAt: t, hits: s.hits + 1 } : s)), hit: true, out: undefined as string | undefined };
  let next = slots, out: string | undefined;
  if (slots.length >= cap) { out = evict ?? victim(p, slots); next = slots.filter((s) => s.key !== out); }
  return { slots: [...next, { key, inAt: t, usedAt: t, hits: 1 }], hit: false, out };
}

/** How many evictions a round asks about. */
export function evictions(r: Round): number {
  let slots: Slot[] = [], n = 0;
  [...r.reqs].forEach((k, t) => { const s = step(r.policy, r.cap, slots, k, t); if (s.out) n++; slots = s.slots; });
  return n;
}
