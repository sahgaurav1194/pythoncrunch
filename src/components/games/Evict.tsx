// Evict!: requests arrive one by one; on a miss with a full cache, tap the key the policy throws out.
// Simulation in src/lib/evict.ts.
import { useEffect, useState } from 'react';
import { ROUNDS, evictions, step, victim, type Slot } from '../../lib/evict';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('evict');
const TOTAL = ROUNDS.reduce((n, r) => n + evictions(r), 0);

export default function Evict() {
  const [r, setR] = useState(0);
  const [t, setT] = useState(0);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [hits, setHits] = useState(0);
  const [score, setScore] = useState(0);
  const [last, setLast] = useState<null | { ok: boolean; text: string }>(null);
  const [over, setOver] = useState(false);
  const [run, setRun] = useState(0);
  const R = ROUNDS[r];
  const reqs = [...R.reqs];
  const done = t >= reqs.length;
  const key = reqs[t];
  const needsPick = !done && slots.length >= R.cap && !slots.some((s) => s.key === key);

  // Advance through hits and free-slot misses on their own; stop when a pick is needed.
  const advance = (from: number, sl: Slot[], h: number) => {
    let i = from, s = sl, hh = h;
    while (i < reqs.length) {
      const k = reqs[i];
      if (!s.some((x) => x.key === k) && s.length >= R.cap) break;
      const res = step(R.policy, R.cap, s, k, i);
      if (res.hit) hh++;
      s = res.slots; i++;
    }
    setT(i); setSlots(s); setHits(hh);
  };
  useEffect(() => { advance(0, [], 0); }, [r, run]);

  const pick = (k: string) => {
    if (!needsPick) return;
    const right = victim(R.policy, slots);
    const ok = k === right;
    if (ok) setScore((s) => s + 1);
    setLast({ ok, text: ok ? `✓ ${R.policy} evicts ${right}.` : `✗ ${R.policy} evicts ${right}, not ${k}.` });
    const res = step(R.policy, R.cap, slots, key, t, right);
    advance(t + 1, res.slots, hits);
  };
  const next = () => {
    if (r === ROUNDS.length - 1) { setOver(true); return; }
    setR(r + 1); setT(0); setSlots([]); setHits(0); setLast(null);
  };
  const replay = () => { setR(0); setT(0); setSlots([]); setHits(0); setScore(0); setLast(null); setOver(false); setRun((n) => n + 1); };
  if (over) return <GameOver slug={G.slug} score={score} max={TOTAL} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['ROUND', `${r + 1} / ${ROUNDS.length}`], ['POLICY', R.policy], ['RIGHT PICKS', score], ['CACHE HITS', `${hits} / ${Math.min(t, reqs.length)}`]]} />
      <h2 className="game-title">{R.title} ({R.policy}), cache holds {R.cap}</h2>
      <div className="ev-reqs" aria-label="Requests">
        {reqs.map((k, i) => <span key={i} className={`ev-req${i < t ? ' past' : ''}${i === t ? ' now' : ''}`}>{k}</span>)}
      </div>
      <p className="game-tip">{done ? 'Round over.' : needsPick ? <>Request <b>{key}</b> is a miss and the cache is full. Tap the key {R.policy} evicts.</> : ''}</p>
      <div className="ev-slots">
        {slots.map((s) => (
          <button key={s.key} type="button" className="ev-slot" disabled={!needsPick} onClick={() => pick(s.key)}>
            <b>{s.key}</b>
            <small>in at #{s.inAt + 1}</small>
            <small>last used #{s.usedAt + 1}</small>
            <small>{s.hits} {s.hits === 1 ? 'use' : 'uses'}</small>
          </button>
        ))}
      </div>
      {last && !done && <div className={`game-verdict ${last.ok ? 'ok' : 'bad'}`} role="status"><b>{last.text}</b></div>}
      {done && (
        <>
          <div className={`game-verdict ${last?.ok !== false ? 'ok' : 'info'}`} role="status">
            <b>{last?.text} Hit rate this round: {hits} of {reqs.length}.</b>
            <span>{R.why}</span>
            <a className="u" href="/system-design/cache-eviction-lru-lfu/">Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      )}
    </div>
  );
}
