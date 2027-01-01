// Shared by the code editors (Practice.tsx, SqlPlayground.tsx): the result table and the editor keys.
import type { Cell } from '../lib/runners';

const show = (c: Cell) => (c === null ? <i className="null">NULL</i> : String(c));
export function Grid({ cols, rows, caption, more = 0, max = 50 }: { cols: string[]; rows: Cell[][]; caption: string; more?: number; max?: number }) {
  return (
    <div className="sqltable">
      <div className="sqltable-name">{caption}</div>
      <div className="sqltable-scroll">
        <table>
          {cols.length > 0 && <thead><tr>{cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>}
          <tbody>
            {rows.slice(0, max).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{show(c)}</td>)}</tr>)}
            {rows.length === 0 && <tr><td colSpan={Math.max(1, cols.length)} className="empty">(no rows)</td></tr>}
            {(more > 0 || rows.length > max) && <tr><td colSpan={cols.length} className="empty">… {more || rows.length - max} more rows</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Tab indents, Enter keeps the indent (and adds one after a Python colon). */
export function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>, lang: string, set: (v: string) => void, run: () => void) {
  const ta = e.currentTarget, { selectionStart: s, selectionEnd: t, value: v } = ta;
  const unit = lang === 'python' ? '    ' : '  ';
  const put = (text: string, from: number, to: number, caret: number) => {
    const nv = v.slice(0, from) + text + v.slice(to);
    set(nv);
    requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = caret; });
  };
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); return; }
  if (e.key === 'Tab' && !e.shiftKey && s === t) { e.preventDefault(); put(unit, s, t, s + unit.length); return; }
  if (e.key === 'Tab' && e.shiftKey) {
    const ls = v.lastIndexOf('\n', s - 1) + 1;
    const n = v.slice(ls).match(/^ */)![0].length;
    const cut = Math.min(n, unit.length);
    if (cut) { e.preventDefault(); put('', ls, ls + cut, Math.max(ls, s - cut)); }
    else e.preventDefault();
    return;
  }
  if (e.key === 'Enter' && !e.shiftKey && s === t) {
    const ls = v.lastIndexOf('\n', s - 1) + 1, line = v.slice(ls, s);
    let ind = line.match(/^ */)![0];
    if (lang === 'python' && /:\s*$/.test(line)) ind += unit;
    e.preventDefault();
    put('\n' + ind, s, t, s + 1 + ind.length);
  }
}
