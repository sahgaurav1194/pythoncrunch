// "See your own mistake": after a wrong Python submit, replays the learner's code next to a correct run and
// stops at the first step where they split. The comparison comes from public/practice/mistake.py.
// Loaded only when the learner presses the button in Practice.tsx.
import { useEffect, useRef, useState } from 'react';
import type { MistakeStep, Mistake as Data } from '../lib/runners';

const LEAD = 8; // steps shown before the split when it comes late
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Old and new lines without the indentation they share (it stays visible when the fix changes it). */
function trim(...texts: string[]) {
  const ind = texts.flatMap((t) => t.split('\n')).filter((r) => r.trim()).map((r) => r.match(/^ */)![0].length);
  const cut = Math.min(...ind);
  return texts.map((t) => t.split('\n').map((r) => r.slice(cut)).join('\n'));
}

/** `code` in backticks -> <code>. */
export const Say = ({ text }: { text: string }) => <>{text.split('`').map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t))}</>;

function Code({ code, you, right, bad, added, label }: {
  code: string; you?: number; right?: number; bad?: number[]; added?: number[]; label: string;
}) {
  const box = useRef<HTMLPreElement>(null);
  const at = you ?? right;
  // keep the running line in view inside the pane, without scrolling the page
  useEffect(() => {
    const p = box.current, row = p?.querySelector<HTMLElement>(`[data-l="${at}"]`);
    if (p && row && (row.offsetTop < p.scrollTop || row.offsetTop + row.offsetHeight > p.scrollTop + p.clientHeight)) p.scrollTop = row.offsetTop - p.clientHeight / 2;
  }, [at]);
  const gap = (n: number) => added?.includes(n) && (
    <span key={`gap${n}`} className={`mk-line gap ${right === 0 ? 'right' : ''}`}><i>+</i><b>{right === 0 ? '●' : ''}</b><span>a line is missing here</span></span>
  );
  return (
    <pre className="mk-code" ref={box} aria-label={label} tabIndex={0}>
      {gap(0)}
      {code.split('\n').map((t, k) => {
        const n = k + 1, y = you === n, r = right === n;
        return [
          <span key={n} data-l={n} className={`mk-line ${y ? 'you' : ''} ${r ? 'right' : ''} ${bad?.includes(n) ? 'bad' : ''}`}>
            <i>{n}</i><b>{y && <em className="y">●</em>}{r && <em className="r">●</em>}</b><span>{t || ' '}</span>
          </span>,
          gap(n),
        ];
      })}
    </pre>
  );
}

function Values({ you, right, printed }: { you?: MistakeStep; right?: MistakeStep; printed: boolean }) {
  const names = [...new Set([...Object.keys(right?.vars ?? {}), ...Object.keys(you?.vars ?? {})])];
  const rows: [string, string | undefined, string | undefined][] = names.map((n) => [n, you?.vars[n], right?.vars[n]]);
  if (you?.ret !== undefined || right?.ret !== undefined) rows.push(['returns', you?.ret, right?.ret]);
  if (you?.err || right?.err) rows.push(['error', you?.err, right?.err]);
  if (printed) rows.push(['printed', you?.out, right?.out]);
  return (
    <table className="mk-vals">
      <thead><tr><th>Name</th><th><em className="y">●</em> Yours</th><th><em className="r">●</em> Correct</th></tr></thead>
      <tbody>
        {rows.map(([n, a, b]) => (
          <tr key={n} className={a !== b ? 'diff' : ''}><th scope="row">{n}</th><td>{a ?? '–'}</td><td>{b ?? '–'}</td></tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={3} className="none">No variables yet</td></tr>}
      </tbody>
    </table>
  );
}

export default function Mistake({ data: d }: { data: Data }) {
  const fix = d.mode === 'fix';
  const n = Math.max(d.yours?.length ?? 0, d.right?.length ?? 0);
  const stop = fix ? d.at! : n - 1;
  const from = fix ? Math.max(0, stop - LEAD) : 0;
  const [i, setI] = useState(from);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (still()) setI(fix ? stop : 0); else setPlaying(true);
    root.current?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'nearest' });
  }, []);
  useEffect(() => {
    if (!playing) return;
    const end = i < stop ? stop : n - 1;
    if (i >= end) { setPlaying(false); return; }
    const t = setTimeout(() => {
      setI(i + 1);
      if (i + 1 >= end) setPlaying(false);
    }, i === from ? 900 : fix ? 700 : 450);
    return () => clearTimeout(t);
  }, [playing, i]);

  if (d.mode === 'none' || n === 0) return <p className="mk mk-none" ref={root}><Say text={d.say} /></p>;

  // past the end a run rests on its last step
  const you = fix ? d.yours![i] : d.yours![Math.min(i, d.yours!.length - 1)];
  const right = fix ? d.right![i] : d.right![Math.min(i, d.right!.length - 1)];
  const split = fix && i >= stop;
  const lines = d.fixes?.filter((f) => !f.add).flatMap((f) => Array.from({ length: f.end! - f.line + 1 }, (_, k) => f.line + k));
  const added = d.fixes?.filter((f) => f.add).map((f) => f.line);
  const go = (k: number) => { setPlaying(false); setI(Math.max(0, Math.min(n - 1, k))); };
  const printed = d.test === 'stdout';

  return (
    <div className={`mk ${split ? 'is-split' : ''}`} ref={root} role="group" aria-label="See where it went wrong">
      <p className="mk-test">
        {d.test ? <>{printed ? 'Printed output' : <>Checking <code>{d.test}</code></>}: expected <code>{d.expect}</code>, {d.got === 'did not finish' ? 'but your code did not finish' : <>got <code>{d.got}</code></>}</>
          : <>Your code stopped while it was loading: <code>{d.got}</code></>}
      </p>
      <div className={fix ? 'mk-one' : 'mk-two'}>
        {fix
          ? <Code label="Your code" code={d.code!} you={you?.l} right={right?.l} bad={split ? lines : undefined} added={split ? added : undefined} />
          : <>
              <div><div className="sqltable-name">Your code</div><Code label="Your code" code={d.code!} you={you?.l} /></div>
              <div><div className="sqltable-name">Our solution</div><Code label="Our solution" code={d.solution!} right={right?.l} /></div>
            </>}
        {fix && <Values you={you} right={right} printed={printed} />}
      </div>
      {!fix && <div className="mk-one"><Side title="Your values" s={you} printed={printed} /><Side title="Our values" s={right} printed={printed} /></div>}
      <div className="mk-bar">
        <button type="button" className="iq-btn pr-ghost" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step">◀</button>
        <button type="button" className="iq-btn pr-run" onClick={() => {
          if (playing) { setPlaying(false); return; }
          if (i >= n - 1) setI(from);
          setPlaying(true);
        }}>{playing ? '❚❚ Pause' : i >= n - 1 ? '↻ Replay' : split ? '▶ What happens next' : '▶ Play'}</button>
        <button type="button" className="iq-btn pr-ghost" onClick={() => go(i + 1)} disabled={i >= n - 1} aria-label="Next step">▶</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={(e) => go(+e.target.value)} aria-label="Step" />
        <span className="mk-n">{i + 1}/{n}</span>
        {fix && i !== stop && !playing && <button type="button" className="iq-btn pr-ghost" onClick={() => go(stop)}>Go to the split</button>}
      </div>
      {(split || !fix) && (
        <div className="mk-say" role="status">
          {fix && <strong>{d.same ? `Your code was right for ${d.same} step${d.same > 1 ? 's' : ''}. Then it split.` : 'It splits at the very first step.'}</strong>}
          <p><Say text={d.say} /></p>
          {fix && <Fixes fixes={d.fixes!} note={`With ${d.fixes!.length > 1 ? 'these changes' : 'just this change'}, your code passes every check. Other fixes may work too.`} />}
        </div>
      )}
    </div>
  );
}

/** The fix, hidden until the learner asks for it. Shared with SqlMistake.tsx. */
export function Fixes({ fixes, note }: { fixes: { line: number; add?: boolean; old: string; new: string }[]; note: string }) {
  const [shown, setShown] = useState(false);
  if (!shown) return <button type="button" className="iq-btn" onClick={() => setShown(true)}>Show the fix</button>;
  return (
    <>
      {fixes.map((f, k) => {
        const [was, now] = trim(f.old, f.new);
        return (
          <div className="mk-fix" key={k}>
            <span className="mk-where">{!f.add ? `Line ${f.line}` : f.line ? `Add after line ${f.line}` : 'Add at the top'}</span>
            {!f.add && <pre className="old">{was}</pre>}
            {now.trim() ? <pre className="new">{now}</pre> : <p className="mk-note">Remove this line.</p>}
          </div>
        );
      })}
      <p className="mk-note">{note}</p>
    </>
  );
}

function Side({ title, s, printed }: { title: string; s?: MistakeStep; printed: boolean }) {
  const rows = [...Object.entries(s?.vars ?? {}), ...(s?.ret !== undefined ? [['returns', s.ret]] : []), ...(s?.err ? [['error', s.err]] : []), ...(printed ? [['printed', s?.out ?? '']] : [])];
  return (
    <table className="mk-vals">
      <thead><tr><th colSpan={2}>{title}</th></tr></thead>
      <tbody>
        {rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}
        {rows.length === 0 && <tr><td className="none">No variables yet</td></tr>}
      </tbody>
    </table>
  );
}
