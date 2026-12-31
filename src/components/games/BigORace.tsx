// Big-O Race: two snippets, one input size. Bet on the one that takes fewer steps, then watch them race.
// Step counts are the usual rough counts (comparisons, shifts, calls), written out as formulas below.
import { useEffect, useState } from 'react';
import { GameOver, Hud, reduced } from './GameBits';
import { game } from '../../lib/games';

interface Runner { name: string; big: string; code: string; steps: (n: number) => number }
interface Round { title: string; a: Runner; b: Runner; n: number; ns: number[]; why: string; lesson: string }
const G = game('big-o-race');
const lg = (n: number) => Math.ceil(Math.log2(n));
const fib = (n: number) => { let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; };
const BIG = [10, 100, 1_000, 10_000, 100_000, 1_000_000];

const ROUNDS: Round[] = [
  {
    title: 'Is x in the collection?', n: 100_000, ns: BIG, lesson: '/dsa/hash-maps-and-sets/',
    a: { name: 'set', big: 'O(1)', code: 'seen = set(data)\nfound = x in seen', steps: () => 1 },
    b: { name: 'list', big: 'O(n)', code: 'nums = list(data)\nfound = x in nums', steps: (n) => n },
    why: '`in` on a list checks items one by one (n checks when x is missing). A set hashes x and jumps straight to its slot. (Building the set costs n once, so it pays off when you look up many times.)',
  },
  {
    title: 'Two numbers that add up to target', n: 10_000, ns: BIG, lesson: '/dsa/hash-maps-and-sets/',
    a: { name: 'every pair', big: 'O(n²)', code: 'for i in range(n):\n    for j in range(i + 1, n):\n        if a[i] + a[j] == t:\n            return True', steps: (n) => (n * (n - 1)) / 2 },
    b: { name: 'set of seen', big: 'O(n)', code: 'seen = set()\nfor v in a:\n    if t - v in seen:\n        return True\n    seen.add(v)', steps: (n) => n },
    why: 'Checking every pair is n(n−1)/2 steps. Remembering what you have seen turns "is the partner here?" into one set lookup, so one pass is enough.',
  },
  {
    title: 'Find a value in a sorted list', n: 1_000_000, ns: BIG, lesson: '/dsa/binary-search/',
    a: { name: 'binary search', big: 'O(log n)', code: 'i = bisect_left(a, x)\nfound = i < len(a) and a[i] == x', steps: (n) => lg(n) + 1 },
    b: { name: 'scan', big: 'O(n)', code: 'for i, v in enumerate(a):\n    if v == x:\n        return i', steps: (n) => n },
    why: 'Binary search halves the range each step: a million items need about 20 checks. A scan may need all million.',
  },
  {
    title: 'Any duplicates? (tiny list!)', n: 4, ns: [4, 10, 100, 1_000, 10_000, 100_000], lesson: '/dsa/big-o-in-practice/',
    a: { name: 'every pair', big: 'O(n²)', code: 'for i in range(n):\n    for j in range(i + 1, n):\n        if a[i] == a[j]:\n            return True', steps: (n) => (n * (n - 1)) / 2 },
    b: { name: 'sort first', big: 'O(n log n)', code: 'a = sorted(a)\nfor i in range(1, n):\n    if a[i] == a[i - 1]:\n        return True', steps: (n) => n * lg(n) + n },
    why: 'Trap! Big-O describes growth, not speed at one size. With 4 items, 6 pair checks beat sorting plus a pass (12 steps). Watch the table: by n = 100 sorting is 6× ahead, and at 100,000 it wins by thousands of times.',
  },
  {
    title: 'Add n items to the front', n: 50_000, ns: BIG, lesson: '/dsa/queues-and-deques/',
    a: { name: 'list.insert(0)', big: 'O(n²)', code: 'out = []\nfor v in data:\n    out.insert(0, v)', steps: (n) => (n * (n + 1)) / 2 },
    b: { name: 'deque.appendleft', big: 'O(n)', code: 'out = deque()\nfor v in data:\n    out.appendleft(v)', steps: (n) => n },
    why: 'A list is an array: inserting at the front shifts every item one place. A deque has free room at both ends, so each appendleft is one step.',
  },
  {
    title: 'Fibonacci number n', n: 30, ns: [5, 10, 20, 30, 40], lesson: '/dsa/memoization/',
    a: { name: 'memoized', big: 'O(n)', code: '@cache\ndef fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)', steps: (n) => 2 * n - 1 },
    b: { name: 'plain recursion', big: 'O(2ⁿ)', code: 'def fib(n):\n    if n < 2:\n        return n\n    return fib(n - 1) + fib(n - 2)', steps: (n) => 2 * fib(n + 1) - 1 },
    why: 'Plain recursion recomputes the same values again and again: fib(30) makes 2.7 million calls. With @cache each fib(k) is computed once, so about 2n calls.',
  },
  {
    title: 'Empty a list, one item at a time', n: 20_000, ns: BIG, lesson: '/python/big-o-of-list-operations/',
    a: { name: 'pop(0)', big: 'O(n²)', code: 'while items:\n    first = items.pop(0)', steps: (n) => (n * (n + 1)) / 2 },
    b: { name: 'pop()', big: 'O(n)', code: 'while items:\n    last = items.pop()', steps: (n) => n },
    why: 'pop(0) removes the first slot, so every other item shifts left. pop() takes the last one and nothing moves.',
  },
  {
    title: '100 rules per item vs every pair (n = 50)', n: 50, ns: [10, 50, 200, 1_000, 10_000, 100_000], lesson: '/dsa/big-o-in-practice/',
    a: { name: '100 rules each', big: 'O(n)', code: 'for x in items:\n    for rule in RULES:  # 100 rules\n        rule(x)', steps: (n) => 100 * n },
    b: { name: 'every pair', big: 'O(n²)', code: 'for i in range(n):\n    for j in range(i + 1, n):\n        compare(items[i], items[j])', steps: (n) => (n * (n - 1)) / 2 },
    why: 'Trap again! O(n) hides a constant: 100 × 50 = 5,000 steps, while 50 items have only 1,225 pairs. The curves cross near n = 200. After that, O(n²) loses badly.',
  },
];

const fmt = (x: number) => (x >= 1e15 ? x.toExponential(1) : Math.round(x).toLocaleString('en-US'));
const RACE_MS = 1800;

export default function BigORace() {
  const [r, setR] = useState(0);
  const [bet, setBet] = useState<'a' | 'b' | null>(null);
  const [p, setP] = useState(0);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[r];
  const sa = R.a.steps(R.n), sb = R.b.steps(R.n);
  const win: 'a' | 'b' = sa <= sb ? 'a' : 'b';
  const lo = Math.min(sa, sb);

  useEffect(() => {
    if (!bet) return;
    if (reduced()) { setP(1); return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / RACE_MS); setP(k); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [bet, r]);

  const choose = (x: 'a' | 'b') => { if (bet) return; setBet(x); setP(0); if (x === win) setScore((s) => s + 1); };
  const next = () => { if (r === ROUNDS.length - 1) { setOver(true); return; } setR(r + 1); setBet(null); setP(0); };
  const replay = () => { setR(0); setBet(null); setP(0); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  const lane = (k: 'a' | 'b', x: Runner, steps: number) => {
    const w = bet ? Math.min(1, (p * lo) / steps) : 0;
    const finished = bet && w >= 1;
    return (
      <div className={`bo-lane ${k}`}>
        <div className="bo-lane-head"><b>{k.toUpperCase()}: {x.name}</b> <span className="pill">{x.big}</span>{bet && <span className="bo-steps">{fmt(Math.round(Math.min(steps, p * lo)))} / {fmt(steps)} steps</span>}</div>
        <div className="bo-track"><div className="bo-run" style={{ width: `${w * 100}%` }}><span aria-hidden="true">{finished ? '🏁' : '🏃'}</span></div></div>
      </div>
    );
  };
  return (
    <div className="game">
      <Hud items={[['RACE', `${r + 1} / ${ROUNDS.length}`], ['RIGHT BETS', score], ['INPUT', `n = ${fmt(R.n)}`]]} />
      <h2 className="game-title">{R.title}</h2>
      <div className="bo-code">
        {(['a', 'b'] as const).map((k) => (
          <div key={k} className={`bo-pick${bet === k ? ' on' : ''}`}>
            <span className="pane-title">{k.toUpperCase()}: {R[k].name}</span>
            <pre className="cmp-code"><code>{R[k].code}</code></pre>
            {!bet && <button type="button" className="game-btn primary" onClick={() => choose(k)}>Bet on {k.toUpperCase()}</button>}
            {bet === k && <span className="pill">Your bet</span>}
          </div>
        ))}
      </div>
      {!bet && <p className="game-tip">Which one finishes in fewer steps when n = {fmt(R.n)}?</p>}
      {bet && (
        <>
          <div className="bo-race" aria-hidden="true">{lane('a', R.a, sa)}{lane('b', R.b, sb)}</div>
          {p >= 1 && (
            <>
              <div className={`game-verdict ${bet === win ? 'ok' : 'bad'}`} role="status">
                <b>{bet === win ? '✓ Good bet!' : '✗ The other one wins.'} {R[win].name} takes {fmt(Math.min(sa, sb))} {Math.min(sa, sb) === 1 ? 'step' : 'steps'} vs {fmt(Math.max(sa, sb))}{sa !== sb ? ` (${fmt(Math.max(sa, sb) / Math.min(sa, sb))}× fewer)` : ''}.</b>
                <span>{R.why.replace(/`/g, '')}</span>
                <a className="u" href={R.lesson}>Watch the chapter →</a>
              </div>
              <div className="sqltable-scroll">
                <table className="sqltable bo-table">
                  <thead><tr><th>n</th><th>A: {R.a.name}</th><th>B: {R.b.name}</th></tr></thead>
                  <tbody>{R.ns.map((n) => { const x = R.a.steps(n), y = R.b.steps(n); return (
                    <tr key={n} className={n === R.n ? 'now' : ''}><td>{fmt(n)}</td><td className={x <= y ? 'win' : ''}>{fmt(x)}</td><td className={y <= x ? 'win' : ''}>{fmt(y)}</td></tr>
                  ); })}</tbody>
                </table>
              </div>
              <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next race →'}</button></div>
            </>
          )}
        </>
      )}
    </div>
  );
}
