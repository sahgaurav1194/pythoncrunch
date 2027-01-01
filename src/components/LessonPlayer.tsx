// Python lesson player: code on the left with what it printed, names -> objects on the right.
// Controls, autoplay, predict-the-output and cards come from PlayerShell.
import { useMemo, type ReactNode } from 'react';
import PlayerShell from './PlayerShell';
import MemoryView, { objectSlots } from './MemoryView';
import Picture from './Picture';
import { Scene } from './DiagramPlayer';
import Inline from './Inline';
import type { Lesson, ScenePic, Step } from './types';
import { vizHref } from '../lib/visualize';

// a frame is worth predicting when the program has printed something new by then
const printsAt = (s: Step, f: number) => f > 0 && s.frames[f].stdout !== s.frames[f - 1].stdout;

/** A hand-drawn picture with its caption; a guess holds it back one beat. */
function Drawn({ pic, f, guess }: { pic: ScenePic; f: number; guess: boolean }) {
  const scene = useMemo(() => ({ scene: pic.scene, frames: pic.beats }), [pic]);
  const b = pic.at[f];
  return <>
    <div className="scene-wrap"><Scene step={scene} f={b} /></div>
    <p className="say">{guess ? <em>Make your guess below, then see what happens.</em> : <Inline text={pic.beats[b].say} />}</p>
  </>;
}

export function Panes({ step, f, guess, edit = false }: { step: Step; f: number; guess: ReactNode | null; edit?: boolean }) {
  const frame = step.frames[f];
  const slots = useMemo(() => objectSlots(step), [step]);
  const pic = useMemo(() => step.pic && 'views' in step.pic && { views: step.pic.views, ticks: step.pic.at.map((v) => ({ l: [], s: '', v })) }, [step]);
  const lines = step.code.replace(/\n$/, '').split('\n');
  const prevOut = f > 0 ? step.frames[f - 1].stdout : '';
  const fresh = frame.stdout.startsWith(prevOut) ? frame.stdout.slice(prevOut.length) : '';
  const status = frame.event === 'error'
    ? frame.error ?? 'Stopped'
    : frame.event === 'end'
    ? 'Program finished'
    : frame.event === 'return'
      ? `Returning from ${frame.stack[frame.stack.length - 1].name}()`
      : `Next line to run: ${frame.line}`;
  const shown = guess && f > 0 ? f - 1 : f;
  return (
    <div className="panes">
      {step.pic && 'scene' in step.pic && <div className="pane pic-pane">
        <div className="pane-title">PICTURE</div>
        <Drawn pic={step.pic} f={shown} guess={!!guess} />
      </div>}
      {pic && <div className="pane pic-pane">
        <div className="pane-title">PICTURE</div>
        <Picture pic={pic} f={shown} />
      </div>}
      <div className="pane">
        <div className="pane-title">CODE</div>
        <pre className="code">
          {lines.map((l, i) => {
            const n = i + 1;
            const cls = [n === frame.line ? 'cur' : '', step.focus?.includes(n) ? 'focus' : ''].join(' ');
            return (
              <div key={i} className={`ln ${cls}`}>
                <span className="gutter">{n === frame.line ? (frame.event === 'return' ? '↩' : frame.event === 'error' ? '✗' : '➜') : n}</span>
                <span>{l || ' '}</span>
              </div>
            );
          })}
        </pre>
        {edit && <a className="viz-edit" href={vizHref(step.code)}>✎ Edit and run this code</a>}
        <div className={`status${frame.event === 'error' ? ' err' : ''}`} role={frame.event === 'error' ? 'alert' : undefined}>{status}</div>
        <div className="pane-title">OUTPUT</div>
        {guess ? <>{prevOut && <pre className="output"><span className="old">{prevOut}</span></pre>}{guess}</>
          : <pre className="output">{fresh ? <><span className="old">{prevOut}</span><span className="new">{fresh}</span></> : frame.stdout || ' '}</pre>}
      </div>
      <div className="pane">
        <div className="pane-title">MEMORY: NAMES → OBJECTS</div>
        <MemoryView frame={step.frames[shown]} slots={slots} />
      </div>
    </div>
  );
}

export default function LessonPlayer({ lesson }: { lesson: Lesson }) {
  return <PlayerShell steps={lesson.steps} frames={(s) => s.frames.length} reveal={printsAt} delay={1100} part={lesson.part}
    answer={(s, f) => { const a = s.frames[f - 1].stdout, b = s.frames[f].stdout; return b.startsWith(a) ? b.slice(a.length) : null; }}
    render={(s, f, guess) => <Panes key={s.title} step={s} f={f} guess={guess} edit />} />;
}
