// Join Puzzle: build a JOIN's result by pairing rows yourself. The right answers come from SQLite
// at build time (scripts/games.py -> src/generated/games/join-puzzle.json), so they are what a real database returns.
import { useEffect, useState } from 'react';
import data from '../../generated/games/join-puzzle.json';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

type Cell = string | number | null;
interface Table { cols: string[]; rows: Cell[][] }
interface Round { title: string; left: [string, string]; right: [string, string]; join: string; sql: string; why: string; lesson: string; pairs: (number | null)[][]; cols: string[]; rows: Cell[][] }
const TABLES = data.tables as unknown as Record<string, Table>;
const ROUNDS = data.rounds as unknown as Round[];
const G = game('join-puzzle');
const TIME = 90;
type Pick = { side: 'L' | 'R'; id: number | null } | null;
const key = (p: (number | null)[]) => `${p[0]}|${p[1]}`;
const same = (a: (number | null)[][], b: (number | null)[][]) => a.length === b.length && a.map(key).sort().join() === b.map(key).sort().join();
const show = (v: Cell) => (v === null ? 'NULL' : String(v));

function Side({ side, name, alias, pick, onPick, disabled }: { side: 'L' | 'R'; name: string; alias: string; pick: Pick; onPick: (p: Pick) => void; disabled: boolean }) {
  const t = TABLES[name];
  const on = (id: number | null) => pick?.side === side && pick.id === id;
  return (
    <div className="jp-side">
      <div className="pane-title">{side === 'L' ? 'LEFT' : 'RIGHT'}: {name} {alias}</div>
      <div className="sqltable-scroll">
        <table className="sqltable jp-table">
          <thead><tr>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={String(r[0])} className={on(r[0] as number) ? 'on' : ''}>
                {r.map((v, j) => (
                  <td key={j}>{j === 0
                    ? <button type="button" disabled={disabled} aria-pressed={on(r[0] as number)} onClick={() => onPick({ side, id: r[0] as number })}>{show(v)}</button>
                    : <span className={v === null ? 'null' : ''}>{show(v)}</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className={`game-btn jp-null${on(null) ? ' on' : ''}`} disabled={disabled} aria-pressed={on(null)} onClick={() => onPick({ side, id: null })}>no match (NULL)</button>
    </div>
  );
}

export default function JoinPuzzle() {
  const [r, setR] = useState(0);
  const [pick, setPick] = useState<Pick>(null);
  const [pairs, setPairs] = useState<(number | null)[][]>([]);
  const [done, setDone] = useState<null | { ok: boolean; late: boolean }>(null);
  const [left, setLeft] = useState(TIME);
  const [solved, setSolved] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[r];
  const [lt, la] = R.left, [rt, ra] = R.right;

  useEffect(() => {
    if (done || over) return;
    if (left <= 0) { setDone({ ok: false, late: true }); return; }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, done, over]);

  const onPick = (p: Pick) => {
    if (!p) return;
    if (!pick || pick.side === p.side) { setPick(pick && pick.side === p.side && pick.id === p.id ? null : p); return; }
    const pair = p.side === 'L' ? [p.id, pick.id] : [pick.id, p.id];
    if (pair[0] === null && pair[1] === null) { setPick(null); return; }
    setPairs((x) => [...x, pair]);
    setPick(null);
  };
  const check = () => {
    const ok = same(pairs, R.pairs);
    setDone({ ok, late: false });
    if (ok) setSolved((s) => s + 1);
  };
  const next = () => {
    if (r === ROUNDS.length - 1) { setOver(true); return; }
    setR(r + 1); setPairs([]); setPick(null); setDone(null); setLeft(TIME);
  };
  const replay = () => { setR(0); setPairs([]); setPick(null); setDone(null); setLeft(TIME); setSolved(0); setOver(false); };

  if (over) return <GameOver slug={G.slug} score={solved} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  const row = (t: string, id: number | null) => TABLES[t].rows.find((x) => x[0] === id) ?? TABLES[t].cols.map(() => null);
  const head = [...TABLES[lt].cols.map((c) => `${la}.${c}`), ...TABLES[rt].cols.map((c) => `${ra}.${c}`)];
  return (
    <div className="game">
      <Hud items={[['ROUND', `${r + 1} / ${ROUNDS.length}`], ['SOLVED', solved], ['TIME', <span className={left <= 15 && !done ? 'game-warn' : ''}>{done ? '–' : `${left}s`}</span>]]} />
      <h2 className="game-title">{R.title}</h2>
      <pre className="cmp-code jp-sql"><code>{R.sql}</code></pre>
      <p className="game-tip">{pick ? `Now tap its partner on the ${pick.side === 'L' ? 'right' : 'left'} (or “no match”).` : 'Tap a row id on one side, then its partner on the other side.'}</p>
      <div className="jp-board">
        <Side side="L" name={lt} alias={la} pick={pick} onPick={onPick} disabled={!!done} />
        <Side side="R" name={rt} alias={ra} pick={pick} onPick={onPick} disabled={!!done} />
      </div>
      <div className="pane-title">YOUR RESULT ({pairs.length} {pairs.length === 1 ? 'row' : 'rows'})</div>
      <div className="sqltable-scroll">
        <table className="sqltable jp-result">
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}<th aria-label="Remove"></th></tr></thead>
          <tbody>
            {pairs.length === 0 && <tr><td colSpan={head.length + 1} className="null">Empty. Pair some rows above.</td></tr>}
            {pairs.map((p, n) => (
              <tr key={n}>
                {[...row(lt, p[0]), ...row(rt, p[1])].map((v, j) => <td key={j} className={v === null ? 'null' : ''}>{show(v)}</td>)}
                <td><button type="button" className="jp-x" disabled={!!done} aria-label="Remove this row" onClick={() => setPairs((x) => x.filter((_, k) => k !== n))}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!done ? (
        <div className="game-actions">
          <button type="button" className="game-btn" onClick={() => { setPairs([]); setPick(null); }} disabled={!pairs.length}>Clear</button>
          <button type="button" className="game-btn primary" onClick={check}>Check my result</button>
        </div>
      ) : (
        <>
          <div className={`game-verdict ${done.ok ? 'ok' : 'bad'}`} role="status">
            <b>{done.ok ? '✓ Exactly what SQLite returns!' : done.late ? '⏰ Time is up.' : `✗ Not quite. The join returns ${R.pairs.length} rows.`}</b>
            <span>{R.why}</span>
            <a className="u" href={R.lesson}>Watch the chapter →</a>
          </div>
          <div className="pane-title">REAL RESULT FROM SQLITE</div>
          <div className="sqltable-scroll">
            <table className="sqltable">
              <thead><tr>{R.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{R.rows.map((x, n) => <tr key={n}>{x.map((v, j) => <td key={j} className={v === null ? 'null' : ''}>{show(v)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      )}
    </div>
  );
}
