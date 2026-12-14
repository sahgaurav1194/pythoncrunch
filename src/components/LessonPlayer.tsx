import { useEffect, useMemo, useState } from 'react';
import Inline from './Inline';
import { finishLesson, visitLesson } from '../lib/progress';
import MemoryView, { objectSlots } from './MemoryView';
import type { Lesson } from './types';

type Mode = 'beginner' | 'interview';

export default function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [mode, setMode] = useState<Mode>('beginner');
  const [playing, setPlaying] = useState(false);

  const step = lesson.steps[stepIdx];
  const frame = step.frames[frameIdx];
  const last = step.frames.length - 1;
  const slots = useMemo(() => objectSlots(step), [step]);
  const lines = step.code.replace(/\n$/, '').split('\n');

  const goStep = (i: number) => { setStepIdx(i); setFrameIdx(0); setPlaying(false); };
  const next = () => (frameIdx < last ? setFrameIdx(frameIdx + 1) : stepIdx < lesson.steps.length - 1 && goStep(stepIdx + 1));
  const prev = () => (frameIdx > 0 ? setFrameIdx(frameIdx - 1) : stepIdx > 0 && goStep(stepIdx - 1));

  useEffect(() => {
    const saved = localStorage.getItem('pc-mode');
    if (saved === 'beginner' || saved === 'interview') setMode(saved);
  }, []);
  useEffect(() => localStorage.setItem('pc-mode', mode), [mode]);
  useEffect(visitLesson, []);
  useEffect(() => { if (stepIdx === lesson.steps.length - 1) finishLesson(); }, [stepIdx]);

  useEffect(() => {
    if (!playing) return;
    if (frameIdx >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setFrameIdx((f) => f + 1), 1100);
    return () => clearTimeout(t);
  }, [playing, frameIdx, last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const status = frame.event === 'end'
    ? 'Program finished'
    : frame.event === 'return'
      ? `Returning from ${frame.stack[frame.stack.length - 1].name}()`
      : `Next line to run: ${frame.line}`;

  return (
    <div className="player">
      <nav className="steps" aria-label="Steps">
        <div className="steps-title">IN THIS LESSON</div>
        <ol>
          {lesson.steps.map((s, i) => (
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
            <div className="kicker">STEP {stepIdx + 1} / {lesson.steps.length}</div>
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

        <div className="panes">
          <div className="pane">
            <div className="pane-title">CODE</div>
            <pre className="code">
              {lines.map((l, i) => {
                const n = i + 1;
                const cls = [n === frame.line ? 'cur' : '', step.focus?.includes(n) ? 'focus' : ''].join(' ');
                return (
                  <div key={i} className={`ln ${cls}`}>
                    <span className="gutter">{n === frame.line ? (frame.event === 'return' ? '↩' : '➜') : n}</span>
                    <span>{l || ' '}</span>
                  </div>
                );
              })}
            </pre>
            <div className="status">{status}</div>
            <div className="pane-title">OUTPUT</div>
            <pre className="output">{frame.stdout || ' '}</pre>
          </div>
          <div className="pane">
            <div className="pane-title">MEMORY: NAMES → OBJECTS</div>
            <MemoryView frame={frame} slots={slots} />
          </div>
        </div>

        <div className="controls">
          <button onClick={prev} disabled={stepIdx === 0 && frameIdx === 0}>◀ Back</button>
          <button className="play" onClick={() => (frameIdx >= last ? (setFrameIdx(0), setPlaying(true)) : setPlaying(!playing))}>
            {playing ? '❚❚ Pause' : frameIdx >= last ? '↻ Replay' : '▶ Play'}
          </button>
          <button className="next" onClick={next} disabled={stepIdx === lesson.steps.length - 1 && frameIdx === last}>Next ▶</button>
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
