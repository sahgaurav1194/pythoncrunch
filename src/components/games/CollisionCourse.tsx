// Collision Course: put keys into an 8-slot hash table with linear probing, then count the
// probes a lookup needs. Logic in src/lib/probe.ts.
import { useState } from 'react';
import { OPS, SIZE, run } from '../../lib/probe';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('collision-course');
const EMPTY: (string | null)[] = Array(SIZE).fill(null);

export default function CollisionCourse() {
  const [k, setK] = useState(0);
  const [table, setTable] = useState(EMPTY);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const op = OPS[k];
  const res = run(table, op);
  const isPut = 'put' in op;
  const key = isPut ? op.put : op.find;
  const answer = isPut ? res.at : res.checks;

  const choose = (v: number) => { if (pick !== null) return; setPick(v); if (v === answer) setScore((s) => s + 1); };
  const next = () => { if (k === OPS.length - 1) { setOver(true); return; } setTable(res.table); setK(k + 1); setPick(null); };
  const replay = () => { setK(0); setTable(EMPTY); setPick(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={OPS.length} unit={G.unit} onReplay={replay} />;

  const show = pick === null ? table : res.table;
  return (
    <div className="game">
      <Hud items={[['MOVE', `${k + 1} / ${OPS.length}`], ['SCORE', score], ['LOAD', `${table.filter(Boolean).length} / ${SIZE}`]]} />
      <h2 className="game-title">{isPut ? <>put(<code>'{key}'</code>)</> : <>find(<code>'{key}'</code>)</>}</h2>
      <p className="game-tip">Made-up hash: <code>hash('{key}') = {op.h}</code>, so it starts at slot <code>{op.h} % {SIZE} = {op.h % SIZE}</code>. {isPut
        ? 'If that slot is taken, try the next one (wrapping round). Tap the slot where it lands.'
        : 'Check slots from there until you find the key or hit an empty slot. How many slots get checked?'}</p>
      <div className="cc-table" role="group" aria-label="Hash table slots">
        {show.map((v, s) => {
          const onPath = pick !== null && res.path.includes(s);
          return (
            <button key={s} type="button" className={`cc-slot${v ? ' full' : ''}${onPath ? ' path' : ''}${pick !== null && isPut && s === res.at ? ' land' : ''}${pick === s && isPut && s !== res.at ? ' miss' : ''}${s === op.h % SIZE ? ' start' : ''}`}
              disabled={!isPut || pick !== null || !!v} onClick={() => choose(s)} aria-label={`Slot ${s}${v ? `, holds ${v}` : ', empty'}`}>
              <small>{s}</small><b>{v ?? '·'}</b>{onPath && <i>{res.path.indexOf(s) + 1}</i>}
            </button>
          );
        })}
      </div>
      {!isPut && pick === null && (
        <div className="game-actions cc-count">{Array.from({ length: SIZE }, (_, n) => n + 1).map((n) => <button key={n} type="button" className="game-btn" onClick={() => choose(n)}>{n}</button>)}</div>
      )}
      {pick !== null && (
        <>
          <div className={`game-verdict ${pick === answer ? 'ok' : 'bad'}`} role="status">
            <b>{isPut
              ? (pick === answer ? `✓ '${key}' lands in slot ${answer}.` : `✗ '${key}' lands in slot ${answer}.`)
              : (pick === answer ? `✓ ${answer} slots checked.` : `✗ ${answer} slots checked, not ${pick}.`)}
              {' '}Probe path: {res.path.join(' → ')}{!isPut && res.at < 0 ? ' (empty: not found)' : ''}</b>
            <span>{isPut
              ? (res.path.length > 1 ? 'A collision: keys that hash near each other pile up into a cluster, and every later key in that area walks further.' : 'No collision: straight in, O(1).')
              : (res.at < 0 ? 'A miss has to walk the whole cluster to the first empty slot. That is why tables resize early (Python dicts grow at 2/3 full).' : 'A hit stops as soon as it finds the key.')}</span>
            <a className="u" href="/python/dicts-are-hash-tables/">Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{k === OPS.length - 1 ? 'Finish' : 'Next move →'}</button></div>
        </>
      )}
    </div>
  );
}
