// Player for the code courses (Scikit-learn, PyTorch, Keras, Hugging Face, ML Coding).
// Each frame runs a few lines; we show the code, what it printed so far, and every variable with its type and shape.
import type { ReactNode } from 'react';
import PlayerShell from './PlayerShell';
import Inline from './Inline';
import type { CodeStep, CourseLesson } from './course-types';

function Panes({ step, f, guess }: { step: CodeStep; f: number; guess: ReactNode | null }) {
  const frame = step.frames[f];
  // while the learner predicts, the variables and caption stay as they were before this chunk ran
  const shownVars = guess ? (f > 0 ? step.frames[f - 1].vars.map((v) => ({ ...v, ch: false })) : []) : frame.vars;
  const lines = step.code.replace(/\n$/, '').split('\n');
  const done = Math.max(...frame.lines);
  const a = frame.lines[0], b = frame.lines[frame.lines.length - 1];
  const before = step.frames.slice(0, f).map((x) => x.out).join('');
  // the latest chart drawn so far in this step (matplotlib/seaborn lessons)
  const figAt = step.frames.slice(0, f + 1).map((x, k) => [x.fig, k] as const).filter(([x]) => x).pop();
  return (
    <div className="panes code-panes">
      <div className="pane">
        <div className="pane-title">CODE</div>
        <pre className="code">
          {lines.map((l, i) => {
            const n = i + 1;
            const cls = frame.lines.includes(n) ? 'cur' : n > done ? 'later' : '';
            return (
              <div key={i} className={`ln ${cls}`}>
                <span className="gutter">{n === a ? '➜' : n}</span>
                <span>{l || ' '}</span>
              </div>
            );
          })}
        </pre>
        <div className={`status${frame.error ? ' err' : ''}`}>
          {frame.error ? 'Raised an error' : `Ran line${a === b ? '' : 's'} ${a}${a === b ? '' : `–${b}`}`}
        </div>
        <div className="pane-title">OUTPUT</div>
        {guess ? <>{before && <pre className="output"><span className="old">{before}</span></pre>}{guess}</> : <pre className="output">
          {before && <span className="old">{before}</span>}
          {frame.out && <span className={frame.error ? 'new err' : 'new'}>{frame.out}</span>}
          {!before && !frame.out && ' '}
        </pre>}
      </div>
      <div className="pane">
        {figAt && !(guess && figAt[1] === f) && <>
          <div className="pane-title">PLOT</div>
          <img className={`fig${figAt[1] === f ? ' new' : ''}`} src={figAt[0]} alt={`Chart drawn by line ${a}`} loading="lazy" />
        </>}
        <div className="pane-title">VARIABLES: NAME → TYPE, SHAPE, VALUE</div>
        {shownVars.length === 0 && <p className="empty">(nothing yet)</p>}
        <ul className="vars">
          {shownVars.map((v) => (
            <li key={v.n} className={v.ch ? 'ch' : ''}>
              <div className="var-head"><b>{v.n}</b><span className="var-t">{v.t}</span></div>
              {v.v && <pre className="var-v">{v.v}</pre>}
            </li>
          ))}
        </ul>
      </div>
      <p className="say code-say">{guess ? <em>Make your guess, then Reveal to see what happened.</em> : <Inline text={frame.say} />}</p>
    </div>
  );
}

export default function CodePlayer({ lesson }: { lesson: CourseLesson<CodeStep> }) {
  return <PlayerShell steps={lesson.steps} frames={(s) => s.frames.length} reveal={(s, f) => !!s.frames[f].out || !!s.frames[f].fig} part={lesson.part}
    answer={(s, f) => (s.frames[f].fig || s.frames[f].error ? null : s.frames[f].out)}
    render={(s, f, guess) => <Panes step={s} f={f} guess={guess} />} delay={2200} />;
}
