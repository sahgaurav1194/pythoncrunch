// Quorum Quest: choose W (replicas that must confirm a write) and R (replicas a read asks).
// The picture plays the worst case: the write reaches only W nodes, the read asks stale ones first.
import { useState } from 'react';
import { ROUNDS, best, rules } from '../../lib/quorum';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('quorum-quest');

export default function QuorumQuest() {
  const [i, setI] = useState(0);
  const [w, setW] = useState(1);
  const [rd, setRd] = useState(1);
  const [locked, setLocked] = useState(false);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[i];
  const bad = rules(R, w, rd);
  const b = best(R);
  const ok = !bad.length && w === b.w && rd === b.r;
  const down = Math.max(R.downW ?? 0, R.downR ?? 0);
  // Worst case: nodes 0..down-1 are down; the write lands on the first W live nodes; the read asks stale live nodes first.
  const nodes = Array.from({ length: R.n }, (_, k) => k);
  const live = nodes.filter((k) => k >= down);
  const wrote = new Set(live.slice(0, w));
  const writeOk = w <= live.length;
  const readSet = new Set([...live.filter((k) => !wrote.has(k)), ...live.filter((k) => wrote.has(k))].slice(0, rd));
  const readOk = rd <= live.length;
  const fresh = writeOk && readOk && [...readSet].some((k) => wrote.has(k));

  const lock = () => { setLocked(true); if (ok) setScore((s) => s + 1); };
  const next = () => { if (i === ROUNDS.length - 1) { setOver(true); return; } setI(i + 1); setW(1); setRd(1); setLocked(false); };
  const replay = () => { setI(0); setW(1); setRd(1); setLocked(false); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['ROUND', `${i + 1} / ${ROUNDS.length}`], ['SCORE', score], ['N', R.n], ['R + W', rd + w]]} />
      <h2 className="game-title">{R.title}</h2>
      <p className="game-tip">{R.story}</p>
      <div className="qq-nodes" aria-label="Replicas, worst case">
        {nodes.map((k) => {
          const isDown = k < down;
          return (
            <div key={k} className={`qq-node${isDown ? ' down' : wrote.has(k) && writeOk ? ' v2' : ''}${readSet.has(k) && readOk && !isDown ? ' read' : ''}`}>
              <b>node {k + 1}</b>
              <span>{isDown ? '✗ down' : wrote.has(k) && writeOk ? 'v2 (new)' : 'v1 (old)'}</span>
              {readSet.has(k) && readOk && !isDown && <small>read asks</small>}
            </div>
          );
        })}
      </div>
      <p className={`qq-result ${fresh ? 'ok' : 'bad'}`}>
        {!writeOk ? `✗ The write can't get ${w} confirmations with ${down} node${down > 1 ? 's' : ''} down.` : !readOk ? `✗ The read can't reach ${rd} nodes.` : fresh ? '✓ Even in the worst case the read sees v2.' : '✗ Worst case: the read only reaches old copies and returns v1.'}
        {down > 0 && ` (${down} node${down > 1 ? 's' : ''} down in this picture.)`}
      </p>
      <div className="golf-controls">
        <label><span>W: write confirmations <b>{w}</b></span><input type="range" min={1} max={R.n} value={w} onChange={(e) => setW(+e.target.value)} disabled={locked} /></label>
        <label><span>R: replicas per read <b>{rd}</b></span><input type="range" min={1} max={R.n} value={rd} onChange={(e) => setRd(+e.target.value)} disabled={locked} /></label>
      </div>
      {locked ? (
        <>
          <div className={`game-verdict ${ok ? 'ok' : 'bad'}`} role="status">
            <b>{ok ? `✓ Best choice: W = ${w}, R = ${rd}.` : `✗ Best here: W = ${b.w}, R = ${b.r}.`}</b>
            {bad.length > 0 && <ul>{bad.map((x) => <li key={x}>{x}</li>)}</ul>}
            {!bad.length && !ok && <span>Your choice follows the rules, but it isn't the cheapest for what this round says matters most ({R.best === 'both' ? 'reads and writes' : R.best}).</span>}
            <span>{R.why}</span>
            <a className="u" href="/system-design/quorums-and-gossip/">Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{i === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      ) : (
        <div className="game-actions"><button type="button" className="game-btn primary" onClick={lock}>Lock in W = {w}, R = {rd}</button></div>
      )}
    </div>
  );
}
