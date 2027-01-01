// SQL playground (/sql/playground/): pick a sample database, write any SQL, run it. The database stays open
// between runs, so CREATE, INSERT and UPDATE carry over until Reset tables or a page reload.
import { useEffect, useRef, useState } from 'react';
import { Grid, onKey } from './editorBits';
import { SQL_SETS, type SqlSet } from '../lib/sqlSets';
import { MAX_ROWS, type PlayRun, type PlayTable } from '../lib/sqlPlay';
import { playSql } from '../lib/sqlPlayClient';
import { decodeCode, encodeCode } from '../lib/visualize';

const KEY = 'pc-sql-play';
const isExample = (q: string) => !q.trim() || SQL_SETS.some((s) => s.examples.some(([, x]) => x === q));
const num = (n: number) => n.toLocaleString('en-IN');

export default function SqlPlayground({ samples }: { samples: Record<string, PlayTable[]> }) {
  const [set, setSet] = useState<SqlSet>(SQL_SETS[0]);
  const [code, setCode] = useState(SQL_SETS[0].examples[0][1]);
  const [mine, setMine] = useState(''); // the learner's own query, kept when an example replaces it
  const [tables, setTables] = useState<PlayTable[] | null>(null); // null: still the untouched samples
  const [run, setRun] = useState<PlayRun | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const fresh = useRef(true); // the next run must start from the sample tables
  const loaded = useRef(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const put = (q: string) => { setCode(q); requestAnimationFrame(() => area.current?.scrollTo(0, 0)); };

  const go = async (sql = code, db = set) => {
    if (busy || !sql.trim()) return;
    setMsg(''); setBusy('Running…');
    const r = await playSql(fresh.current ? db.setup : undefined, sql, setBusy);
    fresh.current = !!r.lost;
    setBusy(''); setRun(r); setTables(r.lost ? null : r.tables);
  };

  // A shared link (#db=shop&sql=...) wins over the query saved in this browser.
  useEffect(() => {
    const m = location.hash.match(/^#db=(\w+)&sql=([\w-]+)/);
    const shared = m && decodeCode(m[2]);
    let s: { set?: string; code?: string } = {};
    if (shared) s = { set: m![1], code: shared };
    else try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* private mode */ }
    const db = SQL_SETS.find((x) => x.key === s.set) ?? SQL_SETS[0];
    setSet(db);
    if (s.code) setCode(s.code);
    if (shared) go(shared, db);
  }, []);
  useEffect(() => {
    if (!loaded.current) { loaded.current = true; return; }
    const t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ set: set.key, code })); } catch { /* private mode */ } }, 300);
    return () => clearTimeout(t);
  }, [code, set]);

  const reset = () => { fresh.current = true; setTables(null); setRun(null); };
  const load = (q: string) => { if (!isExample(code)) setMine(code); put(q); setRun(null); setMsg(''); };
  const pick = (s: SqlSet) => {
    if (s === set) return;
    setSet(s); reset(); setMsg('');
    if (isExample(code)) put(s.examples[0][1]);
  };
  const share = async () => {
    const hash = `#db=${set.key}&sql=${encodeCode(code)}`;
    history.replaceState(null, '', hash);
    try { await navigator.clipboard.writeText(location.origin + location.pathname + hash); setMsg('Link copied.'); }
    catch { setMsg('The link is in the address bar.'); }
  };
  const list = tables ?? samples[set.key];

  return (
    <div className="sqlp">
      <div className="sqlp-sets" role="group" aria-label="Sample database">
        {SQL_SETS.map((s) => <button key={s.key} type="button" aria-pressed={s === set} disabled={!!busy} onClick={() => pick(s)}>{s.name}</button>)}
      </div>
      <p className="sqlp-about">{set.about}</p>
      <div className="sqlp-cols">
        <section className="practice sqlp-tables" aria-label="Tables">
          <div className="practice-head">
            <h2 className="viz-h">Tables</h2>
            <button type="button" className="iq-btn sqlp-ghost" disabled={!!busy || !tables} onClick={() => { reset(); setMsg('Tables are back to the samples.'); }}>Reset tables</button>
          </div>
          {list.map((t) => (
            <details key={set.key + t.name}>
              <summary>
                <b>{t.name}</b> <span>{t.view ? 'view' : `${num(t.count ?? 0)} ${t.count === 1 ? 'row' : 'rows'}`}</span>
                <small>{t.cols.map((c) => c.name).join(', ')}</small>
              </summary>
              <Grid caption={t.count != null && t.count > t.rows.length ? `First ${t.rows.length} rows` : 'Rows'} cols={t.cols.map((c) => (c.type ? `${c.name} ${c.type}` : c.name))} rows={t.rows} />
            </details>
          ))}
          {list.length === 0 && <p className="practice-busy">No tables left. Press Reset tables to bring the samples back.</p>}
        </section>
        <section className="practice sqlp-main" aria-label="Query editor">
          <div className="practice-head">
            <span className="practice-tag">SQL</span>
            <h2 className="viz-h">Your query</h2>
            <label className="viz-ex">
              <span className="sr">Load an example</span>
              <select value="" disabled={!!busy} onChange={(e) => { const x = set.examples[+e.target.value]; if (x) load(x[1]); }}>
                <option value="">Examples…</option>
                {set.examples.map(([t], i) => <option key={t} value={i}>{t}</option>)}
              </select>
            </label>
          </div>
          <textarea ref={area} className="practice-code" value={code} rows={Math.min(18, Math.max(8, code.split('\n').length + 1))} spellCheck={false}
            aria-label="SQL to run" autoCapitalize="off" autoCorrect="off" autoComplete="off" wrap="off"
            onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => onKey(e, 'sql', setCode, () => go())} />
          <div className="practice-bar">
            <button type="button" className="iq-btn pr-run" onClick={() => go()} disabled={!!busy} title="Ctrl/⌘ + Enter">▶ Run</button>
            <button type="button" className="iq-btn pr-ghost" onClick={share}>Copy link</button>
            {mine && mine !== code && <button type="button" className="iq-btn pr-ghost" onClick={() => { put(mine); setMine(''); }}>Back to my query</button>}
            <span className="viz-note">Ctrl+Enter runs</span>
          </div>
          <div className="practice-out" role="status" aria-live="polite">
            {(busy || msg) && <p className="practice-busy">{busy || msg}</p>}
            {!busy && run?.results.map((r, i) => ('note' in r
              ? <p key={i} className="sqlp-note">✓ {r.note}</p>
              : <Grid key={i} caption={`${run.results.length > 1 ? `Result ${i + 1}: ` : ''}${num(r.total)} ${r.total === 1 ? 'row' : 'rows'}`} cols={r.cols} rows={r.rows} max={MAX_ROWS} more={r.total - r.rows.length} />))}
            {!busy && run?.error && <pre className="practice-err">{run.error}{run.tip && '\n' + run.tip}</pre>}
            {!busy && run && !run.error && run.results.length === 0 && <p className="practice-busy">Nothing to run. Write a query, like SELECT * FROM {list[0]?.name ?? 'my_table'};</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
