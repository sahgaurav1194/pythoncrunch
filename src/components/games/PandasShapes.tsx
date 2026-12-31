// Pandas Shape Shifter: predict what a pandas line prints (shapes, groupby, merge, pivot, melt, concat).
// Answers were recorded from real pandas (scripts/games.py --record), so they match the library.
import { useMemo, useState } from 'react';
import data from '../../generated/games/pandas-shapes.json';
import { GameOver, Hud, order } from './GameBits';
import { game } from '../../lib/games';

type Cell = string | number | null;
interface Level { code: string; choices: string[]; answer: number; why: string; lesson: string }
const LEVELS = data.levels as Level[];
const TABLES = data.tables as Record<string, { cols: string[]; rows: Cell[][] }>;
const G = game('pandas-shapes');
const HEARTS = 3;

export default function PandasShapes() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [hearts, setHearts] = useState(HEARTS);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const lv = LEVELS[i];
  const shown = useMemo(() => order(lv.choices.length, i + 5), [i]);

  const pick = (c: number) => { if (picked !== null) return; setPicked(c); if (c === lv.answer) setScore((s) => s + 1); else setHearts((h) => h - 1); };
  const next = () => { if (hearts <= 0 || i === LEVELS.length - 1) { setOver(true); return; } setI(i + 1); setPicked(null); };
  const replay = () => { setI(0); setPicked(null); setHearts(HEARTS); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={LEVELS.length} unit={G.unit} onReplay={replay} title={hearts <= 0 ? 'Out of hearts!' : undefined} />;

  return (
    <div className="game">
      <Hud items={[['LEVEL', `${i + 1} / ${LEVELS.length}`], ['SCORE', score], ['HEARTS', <span aria-label={`${hearts} hearts`}>{'♥'.repeat(hearts)}<span className="game-dim">{'♥'.repeat(HEARTS - hearts)}</span></span>]]} />
      <div className="pd-tables">
        {Object.entries(TABLES).map(([name, t]) => (
          <div key={name}>
            <div className="pane-title">{name}</div>
            <div className="sqltable-scroll">
              <table className="sqltable">
                <thead><tr><th scope="col"><span className="sr-only">index</span></th>{t.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{t.rows.map((r, n) => <tr key={n}><th scope="row" className="null">{n}</th>{r.map((v, j) => <td key={j} className={v === null ? 'null' : ''}>{v === null ? 'NaN' : String(v)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
      <div className="pc-ask">
        <div className="pane">
          <div className="pane-title">CODE</div>
          <pre className="code">{lv.code.split('\n').map((l, n) => <div key={n} className="ln"><span className="gutter">{n + 1}</span><span>{l || ' '}</span></div>)}</pre>
        </div>
        <div className="pc-q">
          <h2>What does it print?</h2>
          <div className="game-choices">
            {shown.map((c) => (
              <button key={c} type="button" disabled={picked !== null}
                className={`game-choice${picked === null ? '' : c === lv.answer ? ' right' : c === picked ? ' wrong' : ''}`} onClick={() => pick(c)}><code>{lv.choices[c]}</code></button>
            ))}
          </div>
        </div>
      </div>
      {picked !== null && (
        <>
          <div className={`game-verdict ${picked === lv.answer ? 'ok' : 'bad'}`} role="status">
            <b>{picked === lv.answer ? '✓ Right! That is what pandas prints.' : `✗ pandas prints ${lv.choices[lv.answer]}`}</b>
            <span>{lv.why}</span>
            <a className="u" href={lv.lesson}>Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{hearts <= 0 ? 'See your score' : i === LEVELS.length - 1 ? 'Finish' : 'Next level →'}</button></div>
        </>
      )}
    </div>
  );
}
