// Rank Rumble: which column does this window function produce? The right column and two look-alikes
// (other window expressions people confuse it with) all come from SQLite in scripts/games.py.
import { useMemo, useState } from 'react';
import data from '../../generated/games/rank-rumble.json';
import { GameOver, Hud, order } from './GameBits';
import { game } from '../../lib/games';

type Cell = string | number | null;
interface Round { title: string; expr: string; wrong: string[]; sql: string; choices: Cell[][]; why: string; lesson: string }
const T = data.table as { name: string; cols: string[]; rows: Cell[][] };
const ROUNDS = data.rounds as Round[];
const G = game('rank-rumble');
const L = ['A', 'B', 'C'];
const show = (v: Cell) => (v === null ? 'NULL' : String(v));

export default function RankRumble() {
  const [r, setR] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[r];
  const o = useMemo(() => order(3, r + 11), [r]); // o[slot] = index into choices (0 = right)
  const exprs = [R.expr, ...R.wrong];

  const choose = (slot: number) => { if (pick !== null) return; setPick(slot); if (o[slot] === 0) setScore((s) => s + 1); };
  const next = () => { if (r === ROUNDS.length - 1) { setOver(true); return; } setR(r + 1); setPick(null); };
  const replay = () => { setR(0); setPick(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['ROUND', `${r + 1} / ${ROUNDS.length}`], ['SCORE', score]]} />
      <h2 className="game-title">{R.title}</h2>
      <pre className="cmp-code jp-sql"><code>{R.sql}</code></pre>
      <p className="game-tip">Which column is <code>x</code>?</p>
      <div className="sqltable-scroll">
        <table className="sqltable rr-table">
          <thead><tr>{T.cols.map((c) => <th key={c}>{c}</th>)}{o.map((_, s) => <th key={s} className={pick === null ? '' : o[s] === 0 ? 'win' : pick === s ? 'lose' : ''}>{L[s]}</th>)}</tr></thead>
          <tbody>{T.rows.map((row, n) => (
            <tr key={n}>{row.map((v, j) => <td key={j}>{show(v)}</td>)}{o.map((c, s) => <td key={s} className={`rr-c${pick === null ? '' : c === 0 ? ' win' : pick === s ? ' lose' : ''}${R.choices[c][n] === null ? ' null' : ''}`}>{show(R.choices[c][n])}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      {pick === null ? (
        <div className="game-actions">{o.map((_, s) => <button key={s} type="button" className="game-btn primary" onClick={() => choose(s)}>Column {L[s]}</button>)}</div>
      ) : (
        <>
          <div className={`game-verdict ${o[pick] === 0 ? 'ok' : 'bad'}`} role="status">
            <b>{o[pick] === 0 ? '✓ Right!' : `✗ It's column ${L[o.indexOf(0)]}.`}</b>
            <span>{R.why}</span>
            <ul>{o.map((c, s) => <li key={s}><b>{L[s]}</b> = <code>{exprs[c]}</code>{c === 0 ? ' ✓' : ''}</li>)}</ul>
            <a className="u" href={R.lesson}>Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      )}
    </div>
  );
}
