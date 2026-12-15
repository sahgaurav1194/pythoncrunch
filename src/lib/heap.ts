// Heap Hop: a binary min-heap as an array. Each question asks where a value comes to rest after
// push (sift up) or pop (last item moves to the root and sifts down).
export type Op = { push: number } | { pop: true };
export const START = [2, 4, 3, 7, 9, 5];
export const OPS: Op[] = [{ push: 1 }, { push: 8 }, { pop: true }, { push: 6 }, { pop: true }, { pop: true }, { push: 0 }, { pop: true }];

export const parent = (i: number) => (i - 1) >> 1;

/** Returns the new heap, the index where the moving value stopped, and the moving value. */
export function apply(h: number[], op: Op): { heap: number[]; at: number; moving: number; popped?: number } {
  const a = [...h];
  if ('push' in op) {
    a.push(op.push);
    let i = a.length - 1;
    while (i > 0 && a[parent(i)] > a[i]) { [a[i], a[parent(i)]] = [a[parent(i)], a[i]]; i = parent(i); }
    return { heap: a, at: i, moving: op.push };
  }
  const top = a[0], last = a.pop()!;
  if (!a.length) return { heap: a, at: -1, moving: last, popped: top };
  a[0] = last;
  let i = 0;
  for (;;) {
    const l = 2 * i + 1, r = l + 1;
    let m = i;
    if (l < a.length && a[l] < a[m]) m = l;
    if (r < a.length && a[r] < a[m]) m = r;
    if (m === i) break;
    [a[i], a[m]] = [a[m], a[i]];
    i = m;
  }
  return { heap: a, at: i, moving: last, popped: top };
}
