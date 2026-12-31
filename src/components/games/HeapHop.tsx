// Heap Hop: a min-heap drawn as a tree. For each push or pop, tap the spot where the moving value
// comes to rest. Logic in src/lib/heap.ts.
import { useState } from 'react';
import { OPS, START, apply } from '../../lib/heap';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('heap-hop');
const W = 640;
const pos = (i: number) => {
  const level = Math.floor(Math.log2(i + 1)), first = 2 ** level - 1, count = 2 ** level;
  return { x: ((i - first + 0.5) / count) * W, y: 34 + level * 66 };
};

function Tree({ heap, slots, pick, onPick, mark, ghost }: { heap: number[]; slots: number; pick: number | null; onPick?: (i: number) => void; mark?: number; ghost?: boolean }) {
  const H = 34 + Math.floor(Math.log2(Math.max(1, slots))) * 66 + 50;
  return (
    <svg className="golf hh" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Heap as an array: ${heap.join(', ')}`}>
      {Array.from({ length: slots }, (_, i) => i).filter((i) => i > 0).map((i) => { const a = pos(i), b = pos((i - 1) >> 1); return <line key={`e${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="hh-edge" />; })}
      {Array.from({ length: slots }, (_, i) => {
        const p = pos(i), empty = i >= heap.length;
        const cls = `hh-node${empty || (ghost && i === heap.length - 1) ? ' empty' : ''}${pick === i ? ' picked' : ''}${mark === i ? ' mark' : ''}${onPick ? ' live' : ''}`;
        return (
          <g key={i} className={cls} transform={`translate(${p.x},${p.y})`} onClick={onPick ? () => onPick(i) : undefined}
            role={onPick ? 'button' : undefined} tabIndex={onPick ? 0 : undefined} aria-label={onPick ? `Spot ${i}${empty ? ' (new)' : `, now ${heap[i]}`}` : undefined}
            onKeyDown={onPick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i); } } : undefined}>
            <circle r="22" />
            <text y="6" textAnchor="middle">{empty ? '' : heap[i]}</text>
            <text y="38" textAnchor="middle" className="hh-idx">[{i}]</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function HeapHop() {
  const [k, setK] = useState(0);
  const [heap, setHeap] = useState(START);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const op = OPS[k];
  const res = apply(heap, op);
  const isPush = 'push' in op;

  const choose = (i: number) => { if (pick !== null) return; setPick(i); if (i === res.at) setScore((s) => s + 1); };
  const next = () => {
    if (k === OPS.length - 1) { setOver(true); return; }
    setHeap(res.heap); setK(k + 1); setPick(null);
  };
  const replay = () => { setK(0); setHeap(START); setPick(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={OPS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['MOVE', `${k + 1} / ${OPS.length}`], ['SCORE', score], ['ARRAY', `[${heap.join(', ')}]`]]} />
      <h2 className="game-title">{isPush ? <>push(<code>{op.push}</code>)</> : <>pop() → returns <code>{heap[0]}</code></>}</h2>
      <p className="game-tip">{isPush
        ? <>{op.push} goes into the next free spot (dashed), then swaps with its parent while it is smaller. Tap where it stops.</>
        : <>The root leaves. The last item (<code>{heap[heap.length - 1]}</code>) jumps to the root, then swaps with its smaller child while it is bigger. Tap where it stops.</>}</p>
      {pick === null ? (
        <Tree heap={heap} slots={isPush ? heap.length + 1 : heap.length} pick={pick} ghost={!isPush} onPick={(i) => { if (isPush || i < heap.length - 1) choose(i); }} />
      ) : (
        <>
          <Tree heap={res.heap} slots={res.heap.length} pick={pick} mark={res.at} />
          <div className={`game-verdict ${pick === res.at ? 'ok' : 'bad'}`} role="status">
            <b>{pick === res.at ? `✓ Right: ${res.moving} stops at [${res.at}].` : `✗ ${res.moving} stops at [${res.at}], not [${pick}].`}</b>
            <span>{isPush ? 'Sift up: compare with the parent at (i − 1) // 2 and swap while smaller. At most log₂ n swaps.' : 'Sift down: compare with the children at 2i + 1 and 2i + 2, swap with the smaller one while bigger. Also log₂ n.'}</span>
            <a className="u" href="/dsa/heaps-and-top-k/">Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{k === OPS.length - 1 ? 'Finish' : 'Next move →'}</button></div>
        </>
      )}
    </div>
  );
}
