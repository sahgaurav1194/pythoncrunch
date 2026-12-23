// Collision Course: a textbook hash table with 8 slots and linear probing.
// Hash values are made up for the game (real Python hashes strings randomly per run).
export const SIZE = 8;
export type Op = { put: string; h: number } | { find: string; h: number };
export const OPS: Op[] = [
  { put: 'ana', h: 3 }, { put: 'bo', h: 5 }, { put: 'cy', h: 11 }, { put: 'dev', h: 4 },
  { put: 'eve', h: 7 }, { put: 'fay', h: 15 }, { find: 'fay', h: 15 }, { find: 'zed', h: 19 },
];

/** For put: the slot the key lands in. For find: how many slots are checked before it is found or an empty slot ends the search. */
export function run(table: (string | null)[], op: Op) {
  const t = [...table];
  const start = op.h % SIZE;
  const path: number[] = [];
  for (let i = 0; i < SIZE; i++) {
    const s = (start + i) % SIZE;
    path.push(s);
    if ('put' in op) { if (t[s] === null) { t[s] = op.put; return { table: t, at: s, path, checks: path.length }; } }
    else if (t[s] === op.find || t[s] === null) return { table: t, at: t[s] === op.find ? s : -1, path, checks: path.length };
  }
  return { table: t, at: -1, path, checks: path.length };
}
