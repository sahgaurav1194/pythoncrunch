// Practice editor: write SQL or Python, Run it in the browser, Submit to check it, hints, and the model
// solution after a wrong submit. Code and solved state are saved in localStorage (pc-practice:<id>).
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Cell, Mistake as MistakeData, PyResult, PyTest, SqlResult } from '../lib/runners';
import type { SqlMistake as SqlData } from '../lib/sqlMistake';

const Mistake = lazy(() => import('./Mistake'));
const SqlMistake = lazy(() => import('./SqlMistake'));

export interface Exercise {
  id: string; lang: 'sql' | 'python'; title: string; level: string; prompt: string;
  starter: string; solution: string; hints: string[];
  tests?: { expr: string; expect: string }[];
  setup?: string; check?: string | null; ordered?: boolean;
  expected?: { cols: string[]; rows: Cell[][] };
  tables?: { name: string; cols: string[]; rows: Cell[][]; more: number }[];
}

type Out =
  | { kind: 'busy'; msg: string }
  | { kind: 'sql'; res: SqlResult; verdict?: boolean }
  | { kind: 'py'; res: PyResult; verdict?: boolean };

const KEY = 'pc-practice:';
const load = (id: string): { code?: string; solved?: boolean } => {
  try { return JSON.parse(localStorage.getItem(KEY + id) || '{}'); } catch { return {}; }
};
const save = (id: string, v: { code?: string; solved?: boolean }) => {
  try { localStorage.setItem(KEY + id, JSON.stringify({ ...load(id), ...v })); } catch { /* private mode */ }
};

const show = (c: Cell) => (c === null ? <i className="null">NULL</i> : String(c));
function Grid({ cols, rows, caption, more = 0 }: { cols: string[]; rows: Cell[][]; caption: string; more?: number }) {
  return (
    <div className="sqltable">
      <div className="sqltable-name">{caption}</div>
      <div className="sqltable-scroll">
        <table>
          {cols.length > 0 && <thead><tr>{cols.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>}
          <tbody>
            {rows.slice(0, 50).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{show(c)}</td>)}</tr>)}
            {rows.length === 0 && <tr><td colSpan={Math.max(1, cols.length)} className="empty">(no rows)</td></tr>}
            {(more > 0 || rows.length > 50) && <tr><td colSpan={cols.length} className="empty">… {more || rows.length - 50} more rows</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Tab indents, Enter keeps the indent (and adds one after a Python colon). */
function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>, lang: string, set: (v: string) => void, run: () => void) {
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

export default function Practice({ ex, heading = 'Practice' }: { ex: Exercise; heading?: string }) {
  const [code, setCode] = useState(ex.starter);
  const [out, setOut] = useState<Out | null>(null);
  const [hints, setHints] = useState(0);
  const [solved, setSolved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showSol, setShowSol] = useState(false);
  const [tablesOpen, setTablesOpen] = useState(true);
  const [sent, setSent] = useState(''); // the code last submitted
  const [mistake, setMistake] = useState<{ msg: string } | { data: MistakeData } | { sql: SqlData } | null>(null);
  const finding = !!mistake && 'msg' in mistake;
  const busy = finding || out?.kind === 'busy';
  const first = useRef(true);

  useEffect(() => {
    const s = load(ex.id);
    if (s.code != null) setCode(s.code);
    if (s.solved) setSolved(true);
  }, [ex.id]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => save(ex.id, { code }), 300);
    return () => clearTimeout(t);
  }, [code, ex.id]);

  const go = async (submit: boolean) => {
    if (busy) return;
    setMistake(null);
    setSent(submit ? code : '');
    const { runSql, runPy, sameRows } = await import('../lib/runners');
    if (ex.lang === 'sql') {
      setOut({ kind: 'busy', msg: 'Running…' });
      let res: SqlResult;
      try { res = await runSql(ex.setup!, code, ex.check); }
      catch (e) { res = { cols: [], rows: [], error: 'Could not load SQLite: ' + (e as Error).message }; }
      const ok = submit ? sameRows(res, ex.expected!, !!ex.ordered) : undefined;
      setOut({ kind: 'sql', res, verdict: ok });
      if (submit) done(!!ok);
    } else {
      const res = await runPy(code, submit ? ex.tests! : null, (msg) => setOut({ kind: 'busy', msg }));
      const ok = submit ? !res.error && res.tests.length > 0 && res.tests.every((t) => t.ok) : undefined;
      setOut({ kind: 'py', res, verdict: ok });
      if (submit) done(!!ok);
    }
  };
  const done = (ok: boolean) => {
    if (ok) { setSolved(true); save(ex.id, { solved: true }); import('../lib/confetti').then((m) => m.confetti(0.5, 0.6)); } else setFailed(true);
  };
  const explain = async () => {
    setMistake({ msg: `Comparing your ${ex.lang === 'sql' ? 'query' : 'code'} with a correct run…` });
    const { findMistake, findSqlMistake } = await import('../lib/runners');
    if (ex.lang === 'sql') { setMistake({ sql: await findSqlMistake(ex.setup!, sent, ex) }); return; }
    setMistake({ data: await findMistake(sent, ex.solution, ex.tests!, (msg) => setMistake({ msg })) });
  };
  const reset = () => { setCode(ex.starter); setOut(null); setMistake(null); save(ex.id, { code: ex.starter }); };
  const rows = Math.min(18, Math.max(6, code.split('\n').length + 1));

  return (
    <section className={`practice ${solved ? 'is-solved' : ''}`} aria-label={`${heading}: ${ex.title}`}>
      <header className="practice-head">
        <span className="practice-tag">{ex.lang === 'sql' ? 'SQL' : 'Python'} · {heading}</span>
        <h3>{ex.title}</h3>
        <span className={`pill lvl ${ex.level.toLowerCase()}`}>{ex.level}</span>
        {solved && <span className="pill practice-solved">✓ Solved</span>}
      </header>
      <p className="practice-prompt" dangerouslySetInnerHTML={{ __html: ex.prompt }} />
      {ex.tables && ex.tables.length > 0 && (
        <details className="practice-tables" open={tablesOpen} onToggle={(e) => setTablesOpen((e.target as HTMLDetailsElement).open)}>
          <summary>Tables ({ex.tables.map((t) => t.name).join(', ')})</summary>
          <div className="practice-tgrid">
            {ex.tables.map((t) => <Grid key={t.name} caption={t.name} cols={t.cols} rows={t.rows} more={t.more} />)}
          </div>
        </details>
      )}
      <label className="sr" htmlFor={`code-${ex.id}`}>Your {ex.lang === 'sql' ? 'query' : 'code'}</label>
      <textarea
        id={`code-${ex.id}`} className="practice-code" value={code} rows={rows} spellCheck={false}
        autoCapitalize="off" autoCorrect="off" autoComplete="off" wrap="off"
        onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => onKey(e, ex.lang, setCode, () => go(false))}
      />
      <div className="practice-bar">
        <button type="button" className="iq-btn pr-run" onClick={() => go(false)} disabled={busy} title="Ctrl/⌘ + Enter">▶ Run</button>
        <button type="button" className="iq-btn pr-submit" onClick={() => go(true)} disabled={busy}>✓ Submit</button>
        {hints < ex.hints.length && (
          <button type="button" className="iq-btn pr-ghost" onClick={() => setHints(hints + 1)}>
            Hint{ex.hints.length > 1 ? ` (${ex.hints.length - hints} left)` : ''}
          </button>
        )}
        {(failed || solved) && (
          <button type="button" className="iq-btn pr-ghost" onClick={() => setShowSol(!showSol)} aria-expanded={showSol}>
            {showSol ? 'Hide solution' : solved ? 'Compare with our solution' : 'Show solution'}
          </button>
        )}
        <button type="button" className="iq-btn pr-ghost pr-reset" onClick={reset}>Reset</button>
      </div>
      {hints > 0 && (
        <ol className="practice-hints">
          {ex.hints.slice(0, hints).map((h, i) => <li key={i} dangerouslySetInnerHTML={{ __html: h }} />)}
        </ol>
      )}
      <div className="practice-out" role="status" aria-live="polite">
        {out?.kind === 'busy' && <p className="practice-busy">{out.msg}</p>}
        {out && out.kind !== 'busy' && out.verdict !== undefined && (
          <p className={`practice-verdict ${out.verdict ? 'ok' : 'no'}`}>
            {out.verdict ? '✓ Correct! All checks passed.' : `✗ Not yet. ${hintText(out)}`}
          </p>
        )}
        {out?.kind === 'sql' && (out.res.error
          ? <pre className="practice-err">{out.res.error}</pre>
          : <div className={out.verdict === false ? 'practice-compare' : ''}>
              <Grid caption="Your result" cols={out.res.cols} rows={out.res.rows} />
              {out.verdict === false && <Grid caption="Expected result" cols={ex.expected!.cols} rows={ex.expected!.rows} />}
            </div>)}
        {out?.kind === 'py' && <PyOut res={out.res} />}
        {finding && <p className="practice-busy">{mistake.msg}</p>}
      </div>
      {out && out.kind !== 'busy' && out.verdict === false && !mistake && !/^(Syntax|Indentation|Tab)Error/m.test(out.res.error ?? '') && (
        <button type="button" className="iq-btn mk-open" onClick={explain}>▶ See where it went wrong</button>
      )}
      {mistake && 'sql' in mistake && <Suspense fallback={null}><SqlMistake data={mistake.sql} /></Suspense>}
      {mistake && 'data' in mistake && <Suspense fallback={null}><Mistake data={mistake.data} /></Suspense>}
      {showSol && (
        <div className="practice-sol">
          <div className="sqltable-name">Model solution</div>
          <pre><code>{ex.solution}</code></pre>
          <button type="button" className="iq-btn pr-ghost" onClick={() => setCode(ex.solution)}>Load it into the editor</button>
        </div>
      )}
    </section>
  );
}

function hintText(o: Out) {
  if (o.kind === 'sql') {
    if (o.res.error) return 'Your SQL raised an error.';
    return 'Your rows differ from the expected result below' + (o.res.rows.length ? '' : ' (you returned no rows)') + '.';
  }
  if (o.kind === 'py') {
    if (o.res.error) return 'Your code raised an error.';
    const n = o.res.tests.filter((t) => !t.ok).length;
    return `${n} of ${o.res.tests.length} checks failed.`;
  }
  return '';
}

function PyOut({ res }: { res: PyResult }) {
  return (
    <>
      {res.stdout && <><div className="sqltable-name">Output</div><pre className="practice-stdout">{res.stdout}</pre></>}
      {res.error && <pre className="practice-err">{res.error}</pre>}
      {!res.stdout && !res.error && res.tests.length === 0 && <p className="practice-busy">Ran with no output. Add a <code>print(...)</code> to see values, or press Submit to check.</p>}
      {res.tests.length > 0 && (
        <ul className="practice-tests">
          {res.tests.map((t: PyTest, i) => (
            <li key={i} className={t.ok ? 'ok' : 'no'}>
              <span className="mark">{t.ok ? '✓' : '✗'}</span>
              <code>{t.expr === 'stdout' ? 'printed output' : t.expr}</code>
              {!t.ok && <span className="detail">expected <code>{t.expect}</code>, got <code>{t.got}</code></span>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
