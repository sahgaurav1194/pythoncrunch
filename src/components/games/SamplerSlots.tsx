// Sampler Slots: which next tokens can still be picked after temperature, top-k and top-p?
// Tap every token you think survives. Maths in src/lib/sampler.ts.
import { useMemo, useState } from 'react';
import { PROMPT, ROUNDS, TOKENS, sample } from '../../lib/sampler';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('sampler-slots');
const base = sample({ title: '', temp: 1, why: '' }).before;
const pct = (v: number) => (v > 0 && v < 0.001 ? '<0.1%' : `${(v * 100).toFixed(1)}%`);

export default function SamplerSlots() {
  const [r, setR] = useState(0);
  const [sel, setSel] = useState<boolean[]>(TOKENS.map(() => false));
  const [locked, setLocked] = useState(false);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[r];
  const res = useMemo(() => sample(R), [r]);
  const ok = sel.every((s, i) => s === res.after[i] > 0);

  const lock = () => { setLocked(true); if (ok) setScore((s) => s + 1); };
  const next = () => { if (r === ROUNDS.length - 1) { setOver(true); return; } setR(r + 1); setSel(TOKENS.map(() => false)); setLocked(false); };
  const replay = () => { setR(0); setSel(TOKENS.map(() => false)); setLocked(false); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['ROUND', `${r + 1} / ${ROUNDS.length}`], ['SCORE', score], ['SETTINGS', `T=${R.temp}${R.k ? ` · top-k=${R.k}` : ''}${R.p ? ` · top-p=${R.p}` : ''}`]]} />
      <h2 className="game-title">{R.title}</h2>
      <p className="game-tip">Prompt: <code>{PROMPT} ___</code>. Bars show the model's probabilities at temperature 1. Tap every token that can still be picked.</p>
      <div className="ss-rows">
        {TOKENS.map(([tok, logit], i) => {
          const after = res.after[i], cls = locked ? (after > 0 ? (sel[i] ? 'ok' : 'miss') : sel[i] ? 'bad' : 'out') : sel[i] ? 'on' : '';
          return (
            <button key={tok} type="button" className={`ss-row ${cls}`} disabled={locked} aria-pressed={sel[i]} onClick={() => setSel(sel.map((v, j) => (j === i ? !v : v)))}>
              <span className="ss-tok">{sel[i] ? '☑' : '☐'} {tok}</span>
              <span className="ss-bar"><span style={{ width: `${base[i] * 100}%` }} />{locked && <span className="after" style={{ width: `${after * 100}%` }} />}</span>
              <span className="ss-p">{pct(base[i])}{locked && <> → <b>{pct(after)}</b></>}</span>
              <small className="ss-logit">logit {logit}</small>
            </button>
          );
        })}
      </div>
      {locked ? (
        <>
          <div className={`game-verdict ${ok ? 'ok' : 'bad'}`} role="status">
            <b>{ok ? '✓ Exactly the tokens that survive!' : `✗ Survivors: ${TOKENS.filter((_, i) => res.after[i] > 0).map((t) => t[0]).join(', ')}.`}</b>
            <span>{R.why} The yellow bars show the final, renormalised chances.</span>
            <a className="u" href="/generative-ai/sampling-and-temperature/">Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      ) : (
        <div className="game-actions"><button type="button" className="game-btn primary" onClick={lock} disabled={!sel.some(Boolean)}>Lock in</button></div>
      )}
    </div>
  );
}
