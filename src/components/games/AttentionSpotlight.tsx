// Attention Spotlight: toy 2-D query and key arrows, scored like a transformer
// (softmax of q·k/√d, causal mask). Tap the token that gets the most (or least) attention.
import { useState } from 'react';
import { ROUNDS, weights } from '../../lib/attention';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('attention-spotlight');
const S = 300, C = S / 2, U = 52;

function Arrows({ r, show, w }: { r: (typeof ROUNDS)[number]; show: boolean; w: number[] }) {
  const pt = (v: [number, number]) => [C + v[0] * U, C - v[1] * U];
  const [qx, qy] = pt(r.q);
  return (
    <svg className="golf as-plot" viewBox={`0 0 ${S} ${S}`} role="img" aria-label="Query and key vectors drawn as arrows">
      <defs><marker id="as-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke" /></marker></defs>
      <line x1="0" x2={S} y1={C} y2={C} className="bv-axis" /><line y1="0" y2={S} x1={C} x2={C} className="bv-axis" />
      {r.keys.map((k, i) => {
        const [x, y] = pt(k), masked = r.causal && i > r.qi;
        return (
          <g key={i} className={`as-key${masked ? ' masked' : ''}`} style={show && !masked ? { opacity: 0.35 + 0.65 * (w[i] / Math.max(...w)) } : undefined}>
            <line x1={C} y1={C} x2={x} y2={y} markerEnd="url(#as-a)" />
            <text x={x + (k[0] >= 0 ? 6 : -6)} y={y - 6} textAnchor={k[0] >= 0 ? 'start' : 'end'}>{r.tokens[i]}</text>
          </g>
        );
      })}
      <g className="as-q"><line x1={C} y1={C} x2={qx} y2={qy} markerEnd="url(#as-a)" /><text x={qx + 6} y={qy + 16}>query</text></g>
    </svg>
  );
}

export default function AttentionSpotlight() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[i];
  const w = weights(R);
  const w2 = R.scale ? weights(R, R.scale) : null;
  const visibleIdx = R.tokens.map((_, k) => k).filter((k) => !(R.causal && k > R.qi));
  const answer = typeof R.ask === 'object' ? R.ask.answer
    : R.ask === 'max' ? visibleIdx.reduce((a, b) => (w[b] > w[a] ? b : a)) : visibleIdx.reduce((a, b) => (w[b] < w[a] ? b : a));

  const choose = (k: number) => { if (pick !== null) return; setPick(k); if (k === answer) setScore((s) => s + 1); };
  const next = () => { if (i === ROUNDS.length - 1) { setOver(true); return; } setI(i + 1); setPick(null); };
  const replay = () => { setI(0); setPick(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  const show = pick !== null;
  return (
    <div className="game">
      <Hud items={[['ROUND', `${i + 1} / ${ROUNDS.length}`], ['SCORE', score]]} />
      <h2 className="game-title">{R.title}</h2>
      <p className="game-tip">{R.story} <small>(Toy 2-D vectors made up for the game; real models use hundreds of dimensions.)</small></p>
      <div className="as-wrap">
        <Arrows r={R} show={show} w={w} />
        <div>
          <div className="as-tokens">
            {R.tokens.map((t, k) => {
              const masked = R.causal && k > R.qi;
              return (
                <button key={k} type="button" disabled={typeof R.ask === 'object' || show || masked}
                  className={`as-tok${k === R.qi ? ' me' : ''}${masked ? ' masked' : ''}${show && typeof R.ask !== 'object' ? (k === answer ? ' right' : k === pick ? ' wrong' : '') : ''}`} onClick={() => choose(k)}>
                  {t}{k === R.qi && <small> (query)</small>}{masked && <small> 🔒</small>}
                </button>
              );
            })}
          </div>
          {typeof R.ask === 'object' && (
            <div className="game-choices">{R.ask.choices.map((c, k) => (
              <button key={k} type="button" disabled={show} className={`game-choice${show ? (k === answer ? ' right' : k === pick ? ' wrong' : '') : ''}`} onClick={() => choose(k)}>{c}</button>
            ))}</div>
          )}
          {show && (
            <table className="sqltable as-w">
              <thead><tr><th>token</th><th>q·k/√d</th><th>weight</th>{w2 && <th>q×{R.scale}</th>}</tr></thead>
              <tbody>{R.tokens.map((t, k) => {
                const masked = R.causal && k > R.qi;
                const sc = (R.q[0] * R.keys[k][0] + R.q[1] * R.keys[k][1]) / Math.SQRT2;
                return <tr key={k} className={masked ? 'null' : ''}><td>{t}</td><td>{masked ? '−∞ (masked)' : sc.toFixed(2)}</td><td><span className="as-bar" style={{ width: `${w[k] * 100}%` }} />{(w[k] * 100).toFixed(0)}%</td>{w2 && <td>{(w2[k] * 100).toFixed(0)}%</td>}</tr>;
              })}</tbody>
            </table>
          )}
        </div>
      </div>
      {show && (
        <>
          <div className={`game-verdict ${pick === answer ? 'ok' : 'bad'}`} role="status">
            <b>{pick === answer ? '✓ Right!' : typeof R.ask === 'object' ? `✗ It's: ${R.ask.choices[answer]}` : `✗ It's "${R.tokens[answer]}".`}</b>
            <span>{R.why}</span>
            <a className="u" href="/generative-ai/attention-animated/">Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{i === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      )}
    </div>
  );
}
