// Coin Court: decide "fair" or "rigged" from the flips, then see the exact binomial p-value and
// where the result sits in the fair-coin distribution. Maths in src/lib/coin.ts.
import { useMemo, useState } from 'react';
import { ROUNDS, logPmf, pValue } from '../../lib/coin';
import { GameOver, Hud } from './GameBits';
import { game } from '../../lib/games';

const G = game('coin-court');
const W = 640, H = 150, P = 20;
const fmtP = (p: number) => (p < 0.0001 ? p.toExponential(1) : p.toFixed(4));
const fmtA = (a: number) => (a < 0.01 ? a.toFixed(4) : a.toFixed(2));

function Dist({ n, k, show }: { n: number; k: number; show: boolean }) {
  // Bars for the fair-coin distribution, zoomed to ±4.5 standard deviations around n/2.
  const sd = Math.sqrt(n) / 2, lo = Math.max(0, Math.floor(n / 2 - 4.5 * sd)), hi = Math.min(n, Math.ceil(n / 2 + 4.5 * sd));
  const xs = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const ps = xs.map((x) => Math.exp(logPmf(n, x)));
  const max = Math.max(...ps), lk = logPmf(n, k), bw = (W - 2 * P) / xs.length;
  const kx = P + (Math.min(Math.max(k, lo), hi) - lo + 0.5) * bw;
  return (
    <svg className="golf coin" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Fair-coin distribution of heads in ${n} flips${show ? `, with ${k} marked` : ''}.`}>
      {xs.map((x, i) => {
        const h = (ps[i] / max) * (H - 40), tail = show && logPmf(n, x) <= lk + 1e-9;
        return <rect key={x} x={P + i * bw + (bw > 3 ? 0.5 : 0)} y={H - 22 - h} width={Math.max(1, bw - (bw > 3 ? 1 : 0))} height={h} className={tail ? 'coin-tail' : 'coin-bar'} />;
      })}
      {show && <line x1={kx} x2={kx} y1="6" y2={H - 22} className="tt-line" />}
      <text x={P} y={H - 6} className="golf-axis">{lo}</text>
      <text x={W / 2} y={H - 6} textAnchor="middle" className="golf-axis">{n / 2} heads</text>
      <text x={W - P} y={H - 6} textAnchor="end" className="golf-axis">{hi}</text>
    </svg>
  );
}

export default function CoinCourt() {
  const [r, setR] = useState(0);
  const [pick, setPick] = useState<'fair' | 'rigged' | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[r];
  const p = useMemo(() => pValue(R.n, R.k), [r]);
  const truth = p < R.alpha ? 'rigged' : 'fair';

  const choose = (v: 'fair' | 'rigged') => { if (pick) return; setPick(v); if (v === truth) setScore((s) => s + 1); };
  const next = () => { if (r === ROUNDS.length - 1) { setOver(true); return; } setR(r + 1); setPick(null); };
  const replay = () => { setR(0); setPick(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['CASE', `${r + 1} / ${ROUNDS.length}`], ['SCORE', score], ['α', fmtA(R.alpha)]]} />
      <h2 className="game-title">{R.title}</h2>
      <p className="game-tip">{R.story} Can you reject "the coin is fair" at α = {fmtA(R.alpha)}?</p>
      <p className="coin-flips" aria-label={`${R.k} heads, ${R.n - R.k} tails`}><b>{R.k.toLocaleString('en-US')}</b> heads · <b>{(R.n - R.k).toLocaleString('en-US')}</b> tails · {((100 * R.k) / R.n).toFixed(1)}% heads</p>
      <Dist n={R.n} k={R.k} show={!!pick} />
      {!pick ? (
        <div className="game-actions">
          <button type="button" className="game-btn" onClick={() => choose('fair')}>⚖️ Not enough evidence</button>
          <button type="button" className="game-btn primary" onClick={() => choose('rigged')}>🔨 Rigged: reject "fair"</button>
        </div>
      ) : (
        <>
          <div className={`game-verdict ${pick === truth ? 'ok' : 'bad'}`} role="status">
            <b>{pick === truth ? '✓ Right call.' : '✗ Wrong call.'} p = {fmtP(p)} {p < R.alpha ? '<' : '≥'} α = {fmtA(R.alpha)}, so {truth === 'rigged' ? 'reject "fair".' : 'you can\u2019t reject "fair".'}</b>
            <span>The p-value is the chance a fair coin gives a result at least this lopsided (the shaded bars, both sides). {R.why}</span>
            <a className="u" href={R.lesson}>Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{r === ROUNDS.length - 1 ? 'Finish' : 'Next case →'}</button></div>
        </>
      )}
    </div>
  );
}
