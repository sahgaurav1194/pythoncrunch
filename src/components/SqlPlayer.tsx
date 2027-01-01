// SQL lesson player: the query on the left with its result set, the database tables on the right.
import type { ReactNode } from 'react';
import PlayerShell from './PlayerShell';
import type { Cell, CourseLesson, Result, SqlFrame, SqlStep, Table } from './course-types';

const show = (c: Cell) => (c === null ? <i className="null">NULL</i> : String(c));
const key = (r: Cell[]) => JSON.stringify(r);

// When a clause only removes rows (e.g. FROM -> WHERE), keep the removed rows on screen, struck out.
function withGone(res: Result, prev?: SqlFrame): { row: Cell[]; gone: boolean }[] {
  const cur = res.rows.map((row) => ({ row, gone: false }));
  const p = prev?.result;
  if (!p || p.cols.join('|') !== res.cols.join('|') || p.rows.length <= res.rows.length) return cur;
  const left = new Map<string, number>();
  res.rows.forEach((r) => left.set(key(r), (left.get(key(r)) ?? 0) + 1));
  const out: { row: Cell[]; gone: boolean }[] = [];
  for (const row of p.rows) {
    const n = left.get(key(row)) ?? 0;
    if (n > 0) left.set(key(row), n - 1);
    out.push({ row, gone: n === 0 });
  }
  // only use the struck-out view when every current row came from the previous frame, in order
  const kept = out.filter((r) => !r.gone).map((r) => key(r.row));
  return kept.join('\n') === res.rows.map(key).join('\n') ? out : cur;
}

function Grid({ cols, rows, caption, changed, groups }: { cols: string[]; rows: { row: Cell[]; gone?: boolean }[]; caption: string; changed?: number[]; groups?: number[] }) {
  return (
    <div className="sqltable">
      <div className="sqltable-name">{caption}</div>
      <div className="sqltable-scroll">
        <table>
          <thead><tr>{cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ row, gone }, i) => (
              <tr key={i} className={gone ? 'gone' : changed?.includes(i) ? 'new' : groups ? `g${groups[i] % 6}` : ''}>
                {row.map((c, j) => <td key={j}>{show(c)}</td>)}
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={cols.length} className="empty">(no rows)</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Panes({ step, f, guess }: { step: SqlStep; f: number; guess: ReactNode | null }) {
  const frame = step.frames[f];
  const prev = f > 0 ? step.frames[f - 1] : undefined;
  const lines = step.sql.replace(/\n$/, '').split('\n');
  const status = frame.label
    ? `Clause: ${frame.label}`
    : frame.error ? 'Statement failed' : `Ran line${frame.lines.length > 1 ? 's' : ''} ${frame.lines[0]}${frame.lines.length > 1 ? `–${frame.lines[frame.lines.length - 1]}` : ''}`;
  const res = frame.result;
  const rows = res ? withGone(res, prev) : [];
  const shown = rows.filter((r) => !r.gone).length;
  return (
    <div className="panes">
      <div className="pane">
        <div className="pane-title">QUERY</div>
        <pre className="code">
          {lines.map((l, i) => (
            <div key={i} className={`ln ${frame.lines.includes(i + 1) ? 'cur' : ''}`}>
              <span className="gutter">{frame.lines[0] === i + 1 ? '➜' : i + 1}</span>
              <span>{l || ' '}</span>
            </div>
          ))}
        </pre>
        <div className="status">{status}</div>
        <div className="pane-title">RESULT</div>
        {guess ?? (frame.error ? <pre className="output sql-error">Error: {frame.error}</pre>
          : res ? <Grid cols={res.cols} rows={frame.groups ? res.rows.map((row) => ({ row })) : rows} groups={frame.groups} caption={`${shown} row${shown === 1 ? '' : 's'}${res.total > res.rows.length ? ` (first ${res.rows.length} of ${res.total})` : ''}`} />
          : <pre className="output">OK (no rows returned)</pre>)}
      </div>
      <div className="pane">
        <div className="pane-title">TABLES IN THE DATABASE</div>
        {(guess && prev ? prev : frame).tables.map((t: Table) => (
          <Grid key={t.name} caption={t.name} cols={t.cols} rows={t.rows.map((row) => ({ row }))} changed={guess ? undefined : frame.changed?.[t.name]} />
        ))}
        {frame.tables.length === 0 && <p className="empty">(no tables yet)</p>}
      </div>
    </div>
  );
}

export default function SqlPlayer({ lesson }: { lesson: CourseLesson<SqlStep> }) {
  return <PlayerShell steps={lesson.steps} frames={(s) => s.frames.length} reveal={(s, f) => !s.frames[f].label && (!!s.frames[f].result || !!s.frames[f].error)}
    part={lesson.part} ask="How many rows will this give?"
    answer={(s, f) => { const fr = s.frames[f]; return fr.error ? 'An error' : fr.result ? `${fr.result.total} row${fr.result.total === 1 ? '' : 's'}` : null; }}
    render={(s, f, guess) => <Panes step={s} f={f} guess={guess} />} />;
}
