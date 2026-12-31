// Print Order: tap the output lines in the order Python really prints them (generators, finally,
// decorators, super(), with, lazy map, asyncio). The order comes from running each level for real
// in scripts/games.py -> src/generated/games/print-order.json.
import { useMemo, useState } from 'react';
import data from '../../generated/games/print-order.json';
import { GameOver, Hud, order } from './GameBits';
import { game } from '../../lib/games';

interface Level { title: string; code: string; order: string[]; why: string; lesson: string }
const LEVELS = data.levels as Level[];
const G = game('print-order');

export default function PrintOrder() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [done, setDone] = useState<null | boolean>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const lv = LEVELS[i];
  const pool = useMemo(() => {
    let o = order(lv.order.length, i + 3);
    if (o.every((v, k) => v === k)) o = [...o.slice(1), o[0]];
    return o;
  }, [i]);

  const tap = (k: number) => {
    if (done !== null || picked.includes(k)) return;
    const next = [...picked, k];
    setPicked(next);
    if (next.length === lv.order.length) {
      const ok = next.every((v, n) => v === n);
      setDone(ok);
      if (ok) setScore((s) => s + 1);
    }
  };
  const next = () => {
    if (i === LEVELS.length - 1) { setOver(true); return; }
    setI(i + 1); setPicked([]); setDone(null);
  };
  const replay = () => { setI(0); setPicked([]); setDone(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={LEVELS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['LEVEL', `${i + 1} / ${LEVELS.length}`], ['SCORE', score]]} />
      <h2 className="game-title">{lv.title}</h2>
      <div className="pc-ask">
        <div className="pane">
          <div className="pane-title">CODE</div>
          <pre className="code">{lv.code.split('\n').map((l, n) => <div key={n} className="ln"><span className="gutter">{n + 1}</span><span>{l || ' '}</span></div>)}</pre>
        </div>
        <div className="pc-q">
          <h2>Tap the lines in the order they print</h2>
          <div className="po-pool">
            {pool.map((k) => (
              <button key={k} type="button" className="game-choice" disabled={picked.includes(k) || done !== null} onClick={() => tap(k)}><code>{lv.order[k]}</code></button>
            ))}
          </div>
          <div className="pane-title">OUTPUT</div>
          <ol className="po-out">
            {picked.map((k, n) => <li key={k} className={done === null ? '' : k === n ? 'ok' : 'bad'}><code>{lv.order[k]}</code></li>)}
            {picked.length === 0 && <li className="null">Nothing yet.</li>}
          </ol>
          {done === null && picked.length > 0 && <button type="button" className="game-btn" onClick={() => setPicked(picked.slice(0, -1))}>Undo</button>}
        </div>
      </div>
      {done !== null && (
        <>
          <div className={`game-verdict ${done ? 'ok' : 'bad'}`} role="status">
            <b>{done ? '✓ Exactly the real order!' : `✗ Real order: ${lv.order.join(' → ')}`}</b>
            <span>{lv.why}</span>
            <a className="u" href={lv.lesson}>Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{i === LEVELS.length - 1 ? 'Finish' : 'Next level →'}</button></div>
        </>
      )}
    </div>
  );
}
