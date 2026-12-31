// Predict-the-output games (Pointer Chase, Scope Escape): pick what the last print shows, then the memory
// view plays the code to prove it. Levels come from src/generated/games/<slug>.json (scripts/games.py runs
// each one under the real tracer). Thin wrappers (PointerChase.tsx, ScopeEscape.tsx) pass the data in.
import { useEffect, useMemo, useState } from 'react';
import { Panes } from '../LessonPlayer';
import type { Frame, Step } from '../types';
import { GameOver, Hud, order, reduced } from './GameBits';
import { game } from '../../lib/games';

export interface Level { code: string; choices: string[]; answer: number; why: string; lesson: string; frames: Frame[] }
const HEARTS = 3;

export default function PredictGame({ slug, levels: LEVELS }: { slug: string; levels: Level[] }) {
  const G = game(slug);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [hearts, setHearts] = useState(HEARTS);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [f, setF] = useState(0);
  const [over, setOver] = useState(false);
  const lv = LEVELS[i];
  const step: Step = useMemo(() => ({
    title: '', code: lv.code, explain: { beginner: '', interview: '' }, takeaway: '', interview: { q: '', a: '' }, frames: lv.frames,
  }), [i]);
  const shown = useMemo(() => order(lv.choices.length, i + 7), [i]);

  // After a pick, play the code frame by frame so the arrows move.
  useEffect(() => {
    if (picked === null) return;
    const last = lv.frames.length - 1;
    if (reduced()) { setF(last); return; }
    setF(0);
    let k = 0;
    const t = setInterval(() => { k++; setF(Math.min(k, last)); if (k >= last) clearInterval(t); }, 550);
    return () => clearInterval(t);
  }, [picked, i]);

  const pick = (c: number) => {
    if (picked !== null) return;
    setPicked(c);
    if (c === lv.answer) { setScore((s) => s + 1); setStreak((s) => s + 1); }
    else { setHearts((h) => h - 1); setStreak(0); }
  };
  const next = () => {
    if (hearts <= 0 || i === LEVELS.length - 1) { setOver(true); return; }
    setI(i + 1); setPicked(null); setF(0);
  };
  const replay = () => { setI(0); setPicked(null); setHearts(HEARTS); setScore(0); setStreak(0); setF(0); setOver(false); };

  if (over) return (
    <GameOver slug={G.slug} score={score} max={LEVELS.length} unit={G.unit} onReplay={replay}
      title={hearts <= 0 ? 'Out of hearts!' : undefined}>
      <p>Every level was real Python, run line by line. Want to poke at your own code? Try the <a className="u" href="/python/visualize/">visualizer</a>.</p>
    </GameOver>
  );

  const right = picked === lv.answer;
  const lines = lv.code.split('\n');
  return (
    <div className="game">
      <Hud items={[['LEVEL', `${i + 1} / ${LEVELS.length}`], ['SCORE', score], ['HEARTS', <span aria-label={`${hearts} hearts`}>{'♥'.repeat(hearts)}<span className="game-dim">{'♥'.repeat(HEARTS - hearts)}</span></span>], ['STREAK', streak ? `🔥 ${streak}` : '–']]} />
      {picked === null ? (
        <div className="pc-ask">
          <div className="pane">
            <div className="pane-title">CODE</div>
            <pre className="code">{lines.map((l, n) => <div key={n} className="ln"><span className="gutter">{n + 1}</span><span>{l || ' '}</span></div>)}</pre>
          </div>
          <div className="pc-q">
            <h2>What does the last <code>print</code> show?</h2>
            <div className="game-choices">
              {shown.map((c) => <button key={c} type="button" className="game-choice" onClick={() => pick(c)}><code>{lv.choices[c]}</code></button>)}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className={`game-verdict ${right ? 'ok' : 'bad'}`} role="status">
            <b>{right ? '✓ Right!' : `✗ Not quite. It prints ${lv.choices[lv.answer]}`}</b>
            <span>{lv.why}</span>
            <a className="u" href={lv.lesson}>Watch the chapter →</a>
          </div>
          <Panes step={step} f={f} guess={null} />
          <div className="game-actions">
            <input type="range" min={0} max={lv.frames.length - 1} value={f} onChange={(e) => setF(+e.target.value)} aria-label="Step through the code" />
            <button type="button" className="game-btn primary" onClick={next} autoFocus>
              {hearts <= 0 ? 'See your score' : i === LEVELS.length - 1 ? 'Finish' : 'Next level →'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
