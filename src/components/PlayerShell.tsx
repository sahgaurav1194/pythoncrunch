// Shared lesson chrome for the non-Python courses: step list, level toggle, controls, Takeaway and Interview cards.
// The course-specific canvas comes from `render`.
import { useEffect, useState, type ReactNode } from 'react';
import Inline from './Inline';
import { finishLesson, visitLesson } from '../lib/progress';
import type { StepText } from './course-types';

type Mode = 'beginner' | 'interview';

export default function PlayerShell<S extends StepText>({ steps, frames, render, delay = 1400 }: {
  steps: S[];
  frames: (s: S) => number;
  render: (s: S, frame: number) => ReactNode;
  delay?: number;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [mode, setMode] = useState<Mode>('beginner');
  const [playing, setPlaying] = useState(false);
  const step = steps[stepIdx];
  const last = frames(step) - 1;

  const goStep = (i: number) => { setStepIdx(i); setFrameIdx(0); setPlaying(false); };
  const next = () => (frameIdx < last ? setFrameIdx(frameIdx + 1) : stepIdx < steps.length - 1 && goStep(stepIdx + 1));
  const prev = () => (frameIdx > 0 ? setFrameIdx(frameIdx - 1) : stepIdx > 0 && goStep(stepIdx - 1));

  useEffect(() => {
    const saved = localStorage.getItem('pc-mode');
    if (saved === 'beginner' || saved === 'interview') setMode(saved);
  }, []);
  useEffect(() => localStorage.setItem('pc-mode', mode), [mode]);
  useEffect(visitLesson, []);
  useEffect(() => { if (stepIdx === steps.length - 1) finishLesson(); }, [stepIdx]);
  useEffect(() => {
    if (!playing) return;
    if (frameIdx >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setFrameIdx((f) => f + 1), delay);
    return () => clearTimeout(t);
  }, [playing, frameIdx, last, delay]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="player">
      <nav className="steps" aria-label="Steps">
        <div className="steps-title">IN THIS LESSON</div>
        <ol>
          {steps.map((s, i) => (
            <li key={i}>
              <button className={i === stepIdx ? 'active' : i < stepIdx ? 'done' : ''} onClick={() => goStep(i)}>
                <span className="num">{i + 1}</span>{s.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <section className="stage">
        <header className="stage-head">
          <div>
            <div className="kicker">STEP {stepIdx + 1} / {steps.length}</div>
            <h2>{step.title}</h2>
          </div>
          <div className="mode" role="group" aria-label="Explanation level">
            {(['beginner', 'interview'] as Mode[]).map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m === 'beginner' ? 'Beginner' : 'Interview prep'}
              </button>
            ))}
          </div>
        </header>
        <p className="explain"><Inline text={step.explain[mode]} /></p>
        {render(step, Math.min(frameIdx, last))}
        <div className="controls">
          <button onClick={prev} disabled={stepIdx === 0 && frameIdx === 0}>◀ Back</button>
          <button className="play" onClick={() => (frameIdx >= last ? (setFrameIdx(0), setPlaying(true)) : setPlaying(!playing))}>
            {playing ? '❚❚ Pause' : frameIdx >= last ? '↻ Replay' : '▶ Play'}
          </button>
          <button className="next" onClick={next} disabled={stepIdx === steps.length - 1 && frameIdx === last}>Next ▶</button>
          <input type="range" min={0} max={last} value={frameIdx} aria-label="Frame"
            onChange={(e) => { setPlaying(false); setFrameIdx(+e.target.value); }} />
          <span className="count">{frameIdx + 1}/{last + 1}</span>
        </div>
        <div className="cards">
          <div className="card takeaway"><h3>TAKEAWAY</h3><p><Inline text={step.takeaway} /></p></div>
          <div className="card interview">
            <h3>INTERVIEW ANGLE</h3>
            <p className="q"><Inline text={step.interview.q} /></p>
            <p><Inline text={step.interview.a} /></p>
          </div>
        </div>
      </section>
    </div>
  );
}
