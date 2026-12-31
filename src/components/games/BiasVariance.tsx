// Bias-Variance Dial: pick the polynomial degree you think will generalise, judging only the training
// dots, then the hidden test dots and the true curve show how it really did. Maths in src/lib/fit.ts.
import { useMemo, useState } from 'react';
import { MAX_DEG, ROUNDS, curve, evalPoly, goodPick } from '../../lib/fit';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('bias-variance');
const W = 720, H = 340, P = 28, YR = 2;
const sx = (x: number) => P + ((x + 1) / 2) * (W - 2 * P);
const sy = (y: number) => H / 2 - (Math.max(-YR, Math.min(YR, y)) / YR) * (H / 2 - P);
const line = (f: (x: number) => number) => Array.from({ length: 161 }, (_, i) => { const x = -1 + i / 80; return `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(f(x)).toFixed(1)}`; }).join('');

function ErrorChart({ rows, pick, best }: { rows: { d: number; train: number; truth: number }[]; pick: number; best: number }) {
  const w = 360, h = 150, lo = -4, hi = 1;
  const y = (v: number) => 10 + (1 - (Math.min(hi, Math.max(lo, Math.log10(v + 1e-6))) - lo) / (hi - lo)) * (h - 30);
  const x = (d: number) => 30 + (d / MAX_DEG) * (w - 45);
  const path = (k: 'train' | 'truth') => rows.map((r, i) => `${i ? 'L' : 'M'}${x(r.d)},${y(r[k])}`).join('');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="bv-chart" role="img" aria-label="Training error keeps falling as degree grows, while error on new data falls then rises.">
      <rect x={x(best) - 6} y="6" width="12" height={h - 32} className="bv-best" />
      <path d={path('train')} className="bv-train" /><path d={path('truth')} className="bv-true" />
      <line x1={x(pick)} x2={x(pick)} y1="6" y2={h - 24} className="bv-pick" />
      {rows.map((r) => <text key={r.d} x={x(r.d)} y={h - 8} textAnchor="middle">{r.d}</text>)}
    </svg>
  );
}

export default function BiasVariance() {
  const [r, setR] = useState(0);
  const [d, setD] = useState(1);
  const [locked, setLocked] = useState(false);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[r];
  const c = useMemo(() => curve(R), [r]);
  const row = c.rows[d];
  const ok = goodPick(c.rows, c.best, d);

  const lock = () => { setLocked(true); if (ok) setScore((s) => s + 1); };
  const next = () => { if (r === ROUNDS.length - 1) { setOver(true); return; } setR(r + 1); setD(1); setLocked(false); };
  const replay = () => { setR(0); setD(1); setLocked(false); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['ROUND', `${r + 1} / ${ROUNDS.length}`], ['SCORE', score], ['TRAINING DOTS', R.n]]} />
      <h2 className="game-title">{R.title}</h2>
      <p className="game-tip">{locked ? R.tip : 'Set the degree you think will do best on new data. You only see the training dots.'}</p>
      <svg className="golf bv" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Degree ${d} polynomial through ${R.n} training points.`}>
        <line x1={P} x2={W - P} y1={sy(0)} y2={sy(0)} className="bv-axis" />
        {locked && <path d={line(R.f)} className="bv-truth" />}
        {locked && c.test.map(([x, y], i) => <circle key={`t${i}`} cx={sx(x)} cy={sy(y)} r="3.5" className="bv-testpt" />)}
        <path d={line((x) => evalPoly(row.c, x))} className="bv-fit" />
        {c.train.map(([x, y], i) => <circle key={i} cx={sx(x)} cy={sy(y)} r="5" className="bv-pt" />)}
      </svg>
      <div className="golf-controls">
        <label><span>Polynomial degree <b>{d}</b> {d === 0 ? '(flat line)' : d === 1 ? '(straight line)' : ''}</span>
          <input type="range" min={0} max={MAX_DEG} value={d} onChange={(e) => setD(+e.target.value)} disabled={locked} /></label>
        <code className="golf-rule">training error {row.train.toFixed(4)}</code>
      </div>
      {locked ? (
        <>
          <div className={`game-verdict ${ok ? 'ok' : 'bad'}`} role="status">
            <b>{ok ? `✓ Good call. Degree ${d} generalises well.` : `✗ Degree ${d} ${d < c.best.d ? 'underfits (too simple: high bias)' : 'overfits (too wiggly: high variance)'}. Best here: degree ${c.best.d}.`}</b>
            <span>Grey dots are new data the model never saw; the dashed line is the true pattern. Training error always falls as degree rises. Error on new data falls, then climbs.</span>
            <a className="u" href="/machine-learning/bias-vs-variance/">Watch the chapter →</a>
          </div>
          <ErrorChart rows={c.rows} pick={d} best={c.best.d} />
          <p className="bv-key"><span className="l1">━ error on new data</span> <span className="l2">━ training error</span> <span className="l3">┆ your pick</span> <span className="l4">▮ best degree</span> (by degree, log scale)</p>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      ) : (
        <div className="game-actions"><button type="button" className="game-btn primary" onClick={lock}>Lock in degree {d}</button></div>
      )}
    </div>
  );
}
