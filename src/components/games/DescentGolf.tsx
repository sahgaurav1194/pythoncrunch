// Gradient Descent Golf: pick a learning rate (and later momentum), and each shot runs 12 steps
// of gradient descent on the hole's loss curve. Physics in src/lib/golf.ts.
import { useEffect, useMemo, useState } from 'react';
import { HOLES, STEPS, bottom, shoot } from '../../lib/golf';
import { GameOver, Hud, reduced } from './GameBits';
import { game } from '../../lib/games';

const G = game('gradient-descent-golf');
const W = 720, H = 330, PADX = 30, TOP = 30, BOT = 40;
const LR_MIN = 0.001, LR_MAX = 30, MAX_STROKES = 8;
const lrAt = (k: number) => LR_MIN * Math.pow(LR_MAX / LR_MIN, k / 1000);
const kAt = (lr: number) => Math.round((1000 * Math.log(lr / LR_MIN)) / Math.log(LR_MAX / LR_MIN));
const fmtLr = (lr: number) => (lr >= 10 ? lr.toFixed(1) : lr >= 1 ? lr.toFixed(2) : lr >= 0.1 ? lr.toFixed(3) : lr.toFixed(4));

export default function DescentGolf() {
  const [h, setH] = useState(0);
  const [x, setX] = useState(HOLES[0].start);
  const [k, setK] = useState(kAt(0.05));
  const [beta, setBeta] = useState(0);
  const [strokes, setStrokes] = useState(0);
  const [path, setPath] = useState<number[]>([]);
  const [shown, setShown] = useState(0);
  const [msg, setMsg] = useState<{ t: string; kind: 'ok' | 'bad' | 'info' } | null>(null);
  const [holed, setHoled] = useState(false);
  const [cards, setCards] = useState<number[]>([]);
  const [over, setOver] = useState(false);
  const hole = HOLES[h];
  const lr = lrAt(k);
  const target = useMemo(() => bottom(hole), [h]);
  const flying = shown < path.length - 1;

  // Screen mapping for this hole.
  const view = useMemo(() => {
    const xs = Array.from({ length: 241 }, (_, i) => hole.lo + ((hole.hi - hole.lo) * i) / 240);
    const ys = xs.map(hole.f);
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    const sx = (v: number) => PADX + ((v - hole.lo) / (hole.hi - hole.lo)) * (W - 2 * PADX);
    const sy = (v: number) => TOP + (1 - (v - y0) / (y1 - y0 || 1)) * (H - TOP - BOT);
    const d = xs.map((v, i) => `${i ? 'L' : 'M'}${sx(v).toFixed(1)},${sy(ys[i]).toFixed(1)}`).join('');
    return { sx, sy, d, ground: `${d}L${W - PADX},${H}L${PADX},${H}Z` };
  }, [h]);

  // Hop the ball along the shot, one gradient step at a time.
  useEffect(() => {
    if (!flying) return;
    const t = setTimeout(() => setShown((s) => s + 1), reduced() ? 0 : 170);
    return () => clearTimeout(t);
  }, [shown, path]);

  const swing = () => {
    if (flying || holed) return;
    const s = shoot(hole, x, lr, hole.momentum ? beta : 0);
    const n = strokes + 1 + (s.out ? 1 : 0);
    setStrokes(n);
    setPath(s.path);
    setShown(0);
    const end = s.path[s.path.length - 1];
    if (s.out) {
      setMsg({ t: `Out of bounds after ${s.path.length - 1} steps! The learning rate was too big, so each step overshot further (diverged). +1 penalty, ball back where it was.`, kind: 'bad' });
      return;
    }
    setX(end);
    const moved = Math.abs(end - x);
    if (Math.abs(end - target) <= hole.tol) {
      setHoled(true);
      setMsg({ t: n <= hole.par ? `In the hole in ${n}! ${n < hole.par ? 'Under par.' : 'Par.'}` : `In the hole in ${n} (par ${hole.par}).`, kind: 'ok' });
    } else if (moved < 0.15 * Math.abs(x - target)) {
      setMsg({ t: 'The ball barely moved: the learning rate is too small for slopes this gentle (or it is stuck in a dip).', kind: 'info' });
    } else if (Math.sign(end - target) !== Math.sign(x - target)) {
      setMsg({ t: 'It jumped past the bottom. A slightly smaller learning rate will settle better.', kind: 'info' });
    } else {
      setMsg({ t: Math.abs(hole.f(end) - hole.f(end + 0.01)) < 1e-3 && Math.abs(end - target) > 1 ? 'It settled in a dip that is not the lowest point: a local minimum. Try momentum or a bigger push.' : 'Closer! Take another shot from here.', kind: 'info' });
    }
  };
  const giveUp = strokes >= MAX_STROKES && !holed;
  const next = () => {
    const card = [...cards, holed ? strokes : MAX_STROKES + 1];
    setCards(card);
    if (h === HOLES.length - 1) { setOver(true); return; }
    const nh = h + 1;
    setH(nh); setX(HOLES[nh].start); setStrokes(0); setPath([]); setShown(0); setMsg(null); setHoled(false); setBeta(0);
  };
  const replay = () => { setH(0); setX(HOLES[0].start); setK(kAt(0.05)); setBeta(0); setStrokes(0); setPath([]); setShown(0); setMsg(null); setHoled(false); setCards([]); setOver(false); };

  if (over) {
    const atPar = cards.filter((s, i) => s <= HOLES[i].par).length;
    const total = cards.reduce((a, b) => a + b, 0), par = HOLES.reduce((a, b) => a + b.par, 0);
    return (
      <GameOver slug={G.slug} score={atPar} max={HOLES.length} unit={G.unit} onReplay={replay}>
        <p>Total: {total} strokes (par {par}). Scorecard: {cards.map((s, i) => `${i + 1}: ${s > MAX_STROKES ? '–' : s}`).join(' · ')}</p>
      </GameOver>
    );
  }

  const bx = flying || path.length ? path[Math.min(shown, path.length - 1)] ?? x : x;
  const ballX = path.length ? bx : x;
  const { sx, sy } = view;
  return (
    <div className="game">
      <Hud items={[['HOLE', `${h + 1} / ${HOLES.length}`], ['PAR', hole.par], ['STROKES', strokes], ['CARD', cards.length ? cards.reduce((a, b) => a + b, 0) - HOLES.slice(0, cards.length).reduce((a, b) => a + b.par, 0) : 'E']]} />
      <h2 className="game-title">{hole.name}</h2>
      <p className="game-tip">{hole.tip}</p>
      <svg className="golf" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Loss curve for ${hole.name}. Ball at x = ${ballX.toFixed(2)}, flag at x = ${target.toFixed(2)}.`}>
        <path d={view.ground} className="golf-ground" />
        <path d={view.d} className="golf-line" />
        <rect x={sx(target - hole.tol)} y={TOP - 10} width={sx(target + hole.tol) - sx(target - hole.tol)} height={H - TOP - BOT + 20} className="golf-zone" />
        <g transform={`translate(${sx(target)},${sy(hole.f(target))})`} className="golf-flag">
          <line x1="0" y1="0" x2="0" y2="-46" /><path d="M0,-46 L26,-38 L0,-30 Z" />
        </g>
        {path.slice(0, shown + 1).map((p, i) => <circle key={i} cx={sx(p)} cy={sy(hole.f(p)) - 9} r="3" className="golf-trail" />)}
        <circle cx={sx(ballX)} cy={sy(hole.f(ballX)) - 9} r="9" className="golf-ball" />
        <text x={PADX} y={H - 12} className="golf-axis">x = {ballX.toFixed(2)} · loss = {hole.f(ballX).toFixed(3)} · slope = {((hole.f(ballX + 1e-4) - hole.f(ballX - 1e-4)) / 2e-4).toFixed(3)}</text>
      </svg>
      <div className="golf-controls">
        <label>
          <span>Learning rate <b>{fmtLr(lr)}</b></span>
          <input type="range" min={0} max={1000} value={k} onChange={(e) => setK(+e.target.value)} disabled={flying || holed} aria-valuetext={fmtLr(lr)} />
        </label>
        {hole.momentum && (
          <label>
            <span>Momentum <b>{beta.toFixed(2)}</b></span>
            <input type="range" min={0} max={0.95} step={0.05} value={beta} onChange={(e) => setBeta(+e.target.value)} disabled={flying || holed} />
          </label>
        )}
        <code className="golf-rule">{hole.momentum ? 'v = momentum·v − lr·slope; x = x + v' : 'x = x − lr·slope'} ({STEPS} steps a shot)</code>
      </div>
      {msg && !flying && (
        <div className={`game-verdict ${msg.kind}`} role="status">
          <b>{msg.t}</b>
          {(holed || giveUp) && <a className="u" href={hole.lesson}>Watch the chapter →</a>}
        </div>
      )}
      <div className="game-actions">
        {!holed && !giveUp && <button type="button" className="game-btn primary" onClick={swing} disabled={flying}>⛳ Swing</button>}
        {(holed || giveUp) && !flying && <button type="button" className="game-btn primary" onClick={next} autoFocus>{giveUp ? 'Pick up, next hole →' : h === HOLES.length - 1 ? 'Finish' : 'Next hole →'}</button>}
      </div>
    </div>
  );
}
