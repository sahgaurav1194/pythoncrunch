// "See your own mistake" for SQL: replays a wrong query clause by clause, in the order SQL runs it, next to a
// correct one, and stops at the first clause whose rows differ. The comparison comes from src/lib/sqlMistake.ts.
// Loaded only when the learner presses the button in Practice.tsx.
import { useEffect, useRef, useState } from 'react';
import type { Cell, SqlResult } from '../lib/runners';
import type { SqlMistake as Data, SqlStage } from '../lib/sqlMistake';
import { Fixes, Say, still } from './Mistake';

const MAX = 40;
const show = (c: Cell) => (c === null ? <i className="null">NULL</i> : String(c));

/** The query with the clause that is running marked. */
function Query({ sql, at, tone, label }: { sql: string; at: SqlStage | null; tone: string; label: string }) {
  return (
    <pre className="mk-code mk-sql" aria-label={label} tabIndex={0}>
      {at ? <>{sql.slice(0, at.from)}<mark className={tone}>{sql.slice(at.from, at.to)}</mark>{sql.slice(at.to)}</> : sql}
    </pre>
  );
}

function Rows({ title, res, flag, tone }: { title: React.ReactNode; res: SqlResult; flag: number[]; tone: string }) {
  const n = res.rows.length;
  // long results: keep the rows that differ in view
  const pick = n <= MAX ? res.rows.map((_, i) => i) : [...new Set([...flag.slice(0, MAX / 2), ...res.rows.keys()])].slice(0, MAX).sort((a, b) => a - b);
  return (
    <div className="sqltable">
      <div className="sqltable-name">{title}{!res.error && <span className="mk-count"> · {n} row{n === 1 ? '' : 's'}</span>}</div>
      {res.error ? <pre className="practice-err">{res.error}</pre> : (
        <div className="sqltable-scroll mk-scroll" tabIndex={0}>
          <table>
            {res.cols.length > 0 && <thead><tr>{res.cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>}
            <tbody>
              {pick.map((i) => <tr key={i} className={flag.includes(i) ? `mk-row ${tone}` : ''}>{res.rows[i].map((c, j) => <td key={j}>{show(c)}</td>)}</tr>)}
              {n === 0 && <tr><td colSpan={Math.max(1, res.cols.length)} className="empty">(no rows)</td></tr>}
              {n > MAX && <tr><td colSpan={res.cols.length} className="empty">… {n - MAX} more rows</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function SqlMistake({ data: d }: { data: Data }) {
  const fix = d.mode === 'fix', n = d.stages.length, stop = fix ? d.at : n - 1;
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still()) setI(fix ? stop : 0); else setPlaying(stop > 0);
    root.current?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'nearest' });
  }, []);
  useEffect(() => {
    if (!playing) return;
    const end = i < stop ? stop : n - 1;
    if (i >= end) { setPlaying(false); return; }
    const t = setTimeout(() => { setI(i + 1); if (i + 1 >= end) setPlaying(false); }, 1500);
    return () => clearTimeout(t);
  }, [playing, i]);
  if (!n) return <p className="mk mk-none" ref={root}><Say text={d.say} /></p>;

  const p = d.stages[i], split = fix && i >= stop;
  const go = (k: number) => { setPlaying(false); setI(k); };
  const right = d.stages.slice(0, stop).filter((s) => s.yours).length;
  return (
    <div className={`mk ${split ? 'is-split' : ''}`} ref={root} role="group" aria-label="See where it went wrong">
      <p className="mk-test">SQL doesn't run a query top to bottom. Follow the rows through each clause, in the order SQL runs them.</p>
      <ol className="mk-stages">
        {d.stages.map((s, k) => (
          <li key={k}><button type="button" className={`${k === i ? 'on' : ''} ${fix && k < stop ? 'ok' : ''} ${fix && k === stop && i >= stop ? 'no' : ''}`} aria-current={k === i ? 'step' : undefined} onClick={() => go(k)}>
            {fix && i >= k && k < stop ? '✓ ' : fix && k === stop && i >= stop ? '✗ ' : ''}{s.label}
          </button></li>
        ))}
      </ol>
      {fix ? <Query label="Your query" sql={d.sql} at={p.yours} tone={split && i === stop ? 'you' : 'both'} /> : (
        <div className="mk-two">
          <div><div className="sqltable-name">Your query</div><Query label="Your query" sql={d.sql} at={p.yours} tone="you" /></div>
          <div><div className="sqltable-name">Our query</div><Query label="Our query" sql={d.solution} at={p.right} tone="right" /></div>
        </div>
      )}
      <div className="mk-one mk-res">
        <Rows title={<><em className="y">●</em> Yours after {p.label}</>} res={p.mine} flag={fix ? p.extra : []} tone="you" />
        <Rows title={<><em className="r">●</em> {fix ? 'Correct' : 'Ours'} after {p.label}</>} res={p.correct} flag={fix ? p.missing : []} tone="right" />
      </div>
      <div className="mk-bar">
        <button type="button" className="iq-btn pr-ghost" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous clause">◀</button>
        <button type="button" className="iq-btn pr-run" onClick={() => {
          if (playing) { setPlaying(false); return; }
          if (i >= n - 1) setI(0);
          setPlaying(true);
        }}>{playing ? '❚❚ Pause' : i >= n - 1 ? '↻ Replay' : split ? '▶ What happens next' : '▶ Play'}</button>
        <button type="button" className="iq-btn pr-ghost" onClick={() => go(i + 1)} disabled={i >= n - 1} aria-label="Next clause">▶</button>
        <span className="mk-n">{i + 1}/{n}</span>
        {fix && i !== stop && !playing && <button type="button" className="iq-btn pr-ghost" onClick={() => go(stop)}>Go to the split</button>}
      </div>
      {(split || !fix) && (
        <div className="mk-say" role="status">
          {fix && <strong>{right ? `Your rows were right for ${right} clause${right > 1 ? 's' : ''}. Then they split.` : 'Your rows split at the very first clause.'}</strong>}
          <p><Say text={d.say} /></p>
          {fix && <Fixes fixes={d.fixes} note={`With ${d.fixes.length > 1 ? 'these changes' : 'just this change'}, your query returns the expected rows. Other fixes may work too.`} />}
        </div>
      )}
    </div>
  );
}
