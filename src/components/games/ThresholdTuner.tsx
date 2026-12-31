// Threshold Tuner: slide the decision threshold over one model's scores to meet each goal
// (no false positives, no misses, lowest cost, best F1, best accuracy). Maths in src/lib/threshold.ts.
import { useState } from 'react';
import { GOALS, ITEMS, bestScore, counts, f1, precision, recall } from '../../lib/threshold';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('threshold-tuner');
const W = 520, H = 120, P = 20;
const sx = (v: number) => P + v * (W - 2 * P);
const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function ThresholdTuner() {
  const [r, setR] = useState(0);
  const [t, setT] = useState(50);
  const [locked, setLocked] = useState(false);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const goal = GOALS[r];
  const th = t / 100;
  const c = counts(th);
  const best = bestScore(goal);
  const ok = goal.score(c) === best;

  const lock = () => { setLocked(true); if (ok) setScore((s) => s + 1); };
  const next = () => { if (r === GOALS.length - 1) { setOver(true); return; } setR(r + 1); setT(50); setLocked(false); };
  const replay = () => { setR(0); setT(50); setLocked(false); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={GOALS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['GOAL', `${r + 1} / ${GOALS.length}`], ['SCORE', score], ['THRESHOLD', th.toFixed(2)]]} />
      <h2 className="game-title">{goal.title}</h2>
      <p className="game-tip">{goal.story}</p>
      <svg className="golf tt" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`24 cases on a score line; threshold at ${th.toFixed(2)}. Cases at or above it are flagged positive.`}>
        <rect x={sx(Math.min(th, 1))} y="8" width={Math.max(0, W - P - sx(Math.min(th, 1)))} height={H - 40} className="tt-flag" />
        <line x1={P} x2={W - P} y1={H - 32} y2={H - 32} className="bv-axis" />
        {ITEMS.map((it, i) => (
          <g key={i} transform={`translate(${sx(it.s)},${it.pos ? 30 : 62})`}>
            {it.pos ? <circle r="8" className="tt-pos" /> : <rect x="-7" y="-7" width="14" height="14" rx="3" className="tt-neg" />}
            {(it.s >= th) !== it.pos && <text y="4" textAnchor="middle" className="tt-x">✗</text>}
          </g>
        ))}
        <line x1={sx(Math.min(th, 1))} x2={sx(Math.min(th, 1))} y1="4" y2={H - 26} className="tt-line" />
        {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={sx(v)} y={H - 10} textAnchor="middle" className="golf-axis">{v}</text>)}
      </svg>
      <p className="game-tip tt-key"><span className="tt-dot pos" /> really positive · <span className="tt-dot neg" /> really negative · shaded = flagged positive · ✗ = wrong</p>
      <div className="golf-controls">
        <label><span>Threshold <b>{th.toFixed(2)}</b></span>
          <input type="range" min={0} max={101} value={t} onChange={(e) => setT(+e.target.value)} disabled={locked} aria-valuetext={th.toFixed(2)} /></label>
        <table className="sqltable tt-cm" aria-label="Confusion matrix">
          <thead><tr><th></th><th>flagged</th><th>not flagged</th></tr></thead>
          <tbody>
            <tr><th>positive</th><td className="ok">TP {c.tp}</td><td className="bad">FN {c.fn}</td></tr>
            <tr><th>negative</th><td className="bad">FP {c.fp}</td><td className="ok">TN {c.tn}</td></tr>
          </tbody>
        </table>
      </div>
      {locked ? (
        <>
          <div className={`game-verdict ${ok ? 'ok' : 'bad'}`} role="status">
            <b>{ok ? '✓ Best possible threshold for this goal!' : '✗ A better threshold exists for this goal.'} Precision {pct(precision(c))} · recall {pct(recall(c))} · F1 {f1(c).toFixed(2)} · accuracy {c.tp + c.tn}/24</b>
            <span>{goal.why}</span>
            <a className="u" href={goal.lesson}>Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === GOALS.length - 1 ? 'Finish' : 'Next goal →'}</button></div>
        </>
      ) : (
        <div className="game-actions"><button type="button" className="game-btn primary" onClick={lock}>Lock in {th.toFixed(2)}</button></div>
      )}
    </div>
  );
}
