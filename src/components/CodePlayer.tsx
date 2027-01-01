// Player for the code courses (Scikit-learn, PyTorch, Keras, Hugging Face, ML Coding, DSA, pandas ...).
// Steps with a picture (`pic`, recorded line by line by scripts/pics.py) play one line at a time: the picture on top,
// the code with the running line below it, then the output and the variables. Steps without one run chunk by chunk.
import type { ReactNode } from 'react';
import PlayerShell from './PlayerShell';
import Inline from './Inline';
import Picture from './Picture';
import { Scene } from './DiagramPlayer';
import { picQuiz, type PicQuiz } from '../lib/picQuiz';
import type { CodeStep, CodeVar, CourseLesson } from './course-types';

const quizzes = new WeakMap<CodeStep, PicQuiz | null>();
function quizAt(step: CodeStep, f: number) {
  if (!step.pic) return null;
  if (!quizzes.has(step)) quizzes.set(step, picQuiz(step.pic, step.code));
  const q = quizzes.get(step);
  return q && q.at === f ? q : null;
}

// hand-drawn pictures use the diagram player's scene; one object per step, so it is measured once
const scenes = new WeakMap<CodeStep, Parameters<typeof Scene>[0]['step']>();
function sceneOf(step: CodeStep) {
  if (!scenes.has(step)) scenes.set(step, { scene: step.pic!.scene!, frames: step.pic!.ticks.map((t) => ({ say: t.s, set: t.set, hot: t.hot })) });
  return scenes.get(step)!;
}

const Vars = ({ vars }: { vars: CodeVar[] }) => <>
  <div className="pane-title">VARIABLES: NAME → TYPE, SHAPE, VALUE</div>
  {vars.length === 0 && <p className="empty">(nothing yet)</p>}
  <ul className="vars">
    {vars.map((v) => (
      <li key={v.n} className={v.ch ? 'ch' : ''}>
        <div className="var-head"><b>{v.n}</b><span className="var-t">{v.t}</span></div>
        {v.v && <pre className="var-v">{v.v}</pre>}
      </li>
    ))}
  </ul>
</>;

const Code = ({ code, on, done }: { code: string; on: number[]; done: number }) => (
  <pre className="code">
    {code.replace(/\n$/, '').split('\n').map((l, i) => {
      const n = i + 1;
      return (
        <div key={i} className={`ln ${on.includes(n) ? 'cur' : n > done ? 'later' : ''}`}>
          <span className="gutter">{n === on[on.length - 1] && on.length > 1 && on[on.length - 1] - on[0] >= on.length ? '➜' : n === on[0] ? '➜' : n}</span>
          <span>{l || ' '}</span>
        </div>
      );
    })}
  </pre>
);

function Output({ before, now, guess, error }: { before: string; now: string; guess: ReactNode | null; error?: boolean }) {
  return <>
    <div className="pane-title">OUTPUT</div>
    {guess ? <>{before && <pre className="output"><span className="old">{before}</span></pre>}{guess}</> : <pre className="output">
      {before && <span className="old">{before}</span>}
      {now && <span className={error ? 'new err' : 'new'}>{now}</span>}
      {!before && !now && ' '}
    </pre>}
  </>;
}

// A step that plays line by line under its picture.
function PicPanes({ step, f, guess }: { step: CodeStep; f: number; guess: ReactNode | null }) {
  const pic = step.pic!, t = pic.ticks[f], j = t.fr ?? 0, frame = step.frames[j];
  const ends = f === pic.ticks.length - 1 || (pic.ticks[f + 1].fr ?? 0) !== j; // the last line of an authored part
  const quiz = !!guess && !!quizAt(step, f);
  const settled = ends && !guess ? j : j - 1;
  const vars = settled >= 0 ? step.frames[settled].vars.map((v) => (settled === j ? v : { ...v, ch: false })) : [];
  const drawn = new Set(pic.ticks.flatMap((x) => x.v).flatMap((k) => { const v = pic.views[k]; return v.k === 'vals' ? (v.c as [string, string][]).map((c) => c[0]) : [v.n]; }));
  const fig = step.frames.slice(0, settled + 1).map((x) => x.fig).filter(Boolean).pop();
  return (
    <div className="panes code-panes with-pic">
      <div className="pane pic-pane">
        <div className="pane-title">PICTURE</div>
        {fig ? <img className="fig" src={fig} alt={`Chart drawn by line ${frame.lines[0]}`} /> : pic.scene ? <div className="scene-wrap"><Scene step={sceneOf(step)} f={guess && f > 0 ? f - 1 : f} /></div> : <Picture pic={pic} f={guess && f > 0 ? f - 1 : f} />}
        {quiz ? guess : <p className="say">{guess ? <em>Make your guess below, then see what happens.</em> : <><Inline text={t.s} />{ends && <>{t.s && ' '}<b><Inline text={frame.say} /></b></>}</>}</p>}
      </div>
      <div className="pane">
        <div className="pane-title">CODE</div>
        <Code code={step.code} on={t.l} done={Math.max(...frame.lines)} />
      </div>
      <div className="pane">
        <Output before={pic.ticks.slice(0, f).map((x) => x.o ?? '').join('')} now={guess ? '' : t.o ?? ''} guess={quiz ? null : guess} error={ends && frame.error} />
        {vars.some((v) => !drawn.has(v.n)) && <Vars vars={vars.filter((v) => !drawn.has(v.n))} />}
      </div>
    </div>
  );
}

function Panes({ step, f, guess }: { step: CodeStep; f: number; guess: ReactNode | null }) {
  const frame = step.frames[f];
  // while the learner predicts, the variables and caption stay as they were before this chunk ran
  const shownVars = guess ? (f > 0 ? step.frames[f - 1].vars.map((v) => ({ ...v, ch: false })) : []) : frame.vars;
  const a = frame.lines[0], b = frame.lines[frame.lines.length - 1];
  const before = step.frames.slice(0, f).map((x) => x.out).join('');
  // the latest chart drawn so far in this step (matplotlib/seaborn lessons)
  const figAt = step.frames.slice(0, f + 1).map((x, k) => [x.fig, k] as const).filter(([x]) => x).pop();
  return (
    <div className="panes code-panes">
      <div className="pane">
        <div className="pane-title">CODE</div>
        <Code code={step.code} on={frame.lines} done={b} />
        <div className={`status${frame.error ? ' err' : ''}`}>
          {frame.error ? 'Raised an error' : `Ran line${a === b ? '' : 's'} ${a}${a === b ? '' : `–${b}`}`}
        </div>
        <Output before={before} now={frame.out} guess={guess} error={frame.error} />
      </div>
      <div className="pane">
        {figAt && !(guess && figAt[1] === f) && <>
          <div className="pane-title">PLOT</div>
          <img className={`fig${figAt[1] === f ? ' new' : ''}`} src={figAt[0]} alt={`Chart drawn by line ${a}`} loading="lazy" />
        </>}
        <Vars vars={shownVars} />
      </div>
      <p className="say code-say">{guess ? <em>Make your guess, then Reveal to see what happened.</em> : <Inline text={frame.say} />}</p>
    </div>
  );
}

export default function CodePlayer({ lesson }: { lesson: CourseLesson<CodeStep> }) {
  return <PlayerShell steps={lesson.steps} frames={(s) => s.pic?.ticks.length ?? s.frames.length} part={lesson.part}
    reveal={(s, f) => (s.pic ? !!s.pic.ticks[f].o : !!s.frames[f].out || !!s.frames[f].fig)}
    answer={(s, f) => (s.pic ? (s.frames[s.pic.ticks[f].fr ?? 0].error ? null : s.pic.ticks[f].o ?? null) : s.frames[f].fig || s.frames[f].error ? null : s.frames[f].out)}
    quiz={(s, f) => quizAt(s, f)}
    render={(s, f, guess) => (s.pic ? <PicPanes step={s} f={f} guess={guess} /> : <Panes step={s} f={f} guess={guess} />)} delay={2200} />;
}
