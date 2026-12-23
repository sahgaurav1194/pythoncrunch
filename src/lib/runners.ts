// In-browser runtimes for the practice editors. Both load lazily on the first Run/Submit.
// SQL: sql.js (SQLite compiled to WebAssembly), bundled with the site.
// Python: Pyodide in a Web Worker (public/practice/py-worker.mjs), loaded from the jsDelivr CDN.
import type { SqlJsStatic } from 'sql.js';
import type { SqlMistake, SqlTask } from './sqlMistake';

export type Cell = string | number | null | Uint8Array;
export interface SqlResult { cols: string[]; rows: Cell[][]; error?: string }
export interface PyTest { expr: string; expect: string; got?: string; ok?: boolean }
export interface PyResult { stdout: string; error: string | null; tests: PyTest[] }

/** One executed line: values after it ran. l = line (0 = the line the learner's code is missing). */
export interface MistakeStep { l: number; k: 'line' | 'call'; fn: string; vars: Record<string, string>; ret?: string; err?: string; out?: string }
/** What public/practice/mistake.py returns. "fix": a small change makes the learner's code pass, and `at` is the first
 *  step where the two runs differ. "both": no small change does; both runs are shown. "none": only `say`. */
export interface Mistake {
  mode: 'fix' | 'both' | 'none'; say: string;
  test?: string | null; expect?: string | null; got?: string;
  code?: string; solution?: string;
  yours?: MistakeStep[]; right?: MistakeStep[];
  at?: number; same?: number;
  fixes?: { line: number; end?: number; add?: boolean; old: string; new: string }[];
}

let sqlP: Promise<SqlJsStatic> | null = null;
function sqljs() {
  if (!sqlP) {
    sqlP = (async () => {
      const [{ default: init }, { default: wasm }] = await Promise.all([
        import('sql.js'),
        import('sql.js/dist/sql-wasm.wasm?url'),
      ]);
      return init({ locateFile: () => wasm });
    })();
    sqlP.catch(() => { sqlP = null; });
  }
  return sqlP;
}

/** Fresh database per run: setup, then the learner's SQL (last result set wins), then an optional check query. */
export async function runSql(setup: string, sql: string, check?: string | null): Promise<SqlResult> {
  const [S, { capped }] = await Promise.all([sqljs(), import('./sqlMistake')]);
  return runWith(S, setup, capped(sql, 20_000), check);
}

/** Which clause makes a wrong query wrong? */
export async function findSqlMistake(setup: string, sql: string, task: SqlTask): Promise<SqlMistake> {
  const [S, { explainSql }] = await Promise.all([sqljs(), import('./sqlMistake')]);
  return explainSql((q, first) => runWith(S, first ? setup + ';\n' + first : setup, q), sameRows, sql, task);
}

function runWith(S: SqlJsStatic, setup: string, sql: string, check?: string | null): SqlResult {
  const db = new S.Database();
  try {
    db.run(setup);
    let res = db.exec(sql);
    if (check) res = db.exec(check);
    const last = res[res.length - 1];
    return last ? { cols: last.columns, rows: last.values as Cell[][] } : { cols: [], rows: [] };
  } catch (e) {
    return { cols: [], rows: [], error: (e as Error).message };
  } finally {
    db.close();
  }
}

const cell = (v: Cell) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);
/** Same rows, comparing numbers to 6 decimals; column names are ignored, column count is not. */
export function sameRows(got: SqlResult, want: { cols: string[]; rows: Cell[][] }, ordered: boolean) {
  if (got.error) return false;
  if (got.rows.length !== want.rows.length) return false;
  if (want.rows.length === 0) return true;
  if (got.cols.length !== want.cols.length) return false;
  const a = got.rows.map((r) => JSON.stringify(r.map(cell)));
  const b = want.rows.map((r) => JSON.stringify(r.map(cell)));
  if (!ordered) { a.sort(); b.sort(); }
  return a.every((x, i) => x === b[i]);
}

// ---------- Python ----------
const LIMIT = 10_000; // ms of run time (after packages load) before we stop the worker
const MISTAKE_LIMIT = 25_000; // the same for finding a mistake, which runs the code many times (it aims for 5 s)
let worker: Worker | null = null;
let ready = false;
let seq = 0;
const pending = new Map<number, { resolve: (r: PyResult) => void; limit: number; onStatus: (s: string) => void; timer?: number }>();

function getWorker() {
  if (worker) return worker;
  const w = new Worker('/practice/py-worker.mjs', { type: 'module' });
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'ready') { ready = true; pending.forEach((p) => p.onStatus('Running…')); return; }
    if (m.type === 'fail') { finishAll({ stdout: '', error: 'Could not load Python in this browser: ' + m.error, tests: [] }); return; }
    const p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'start') {
      p.onStatus('Running…');
      p.timer = window.setTimeout(() => {
        w.terminate(); worker = null; ready = false;
        finishAll({ stdout: '', error: `Stopped after ${p.limit / 1000} seconds. Is there an infinite loop?`, tests: [] });
      }, p.limit);
    } else if (m.type === 'done') {
      clearTimeout(p.timer); pending.delete(m.id); p.resolve(m.result);
    }
  };
  worker = w;
  return w;
}

function finishAll(r: PyResult) {
  pending.forEach((p) => { clearTimeout(p.timer); p.resolve(r); });
  pending.clear();
}

type Tests = { expr: string; expect: string }[];

function post<T>(msg: object, limit: number, onStatus: (s: string) => void): Promise<T> {
  const w = getWorker();
  onStatus(ready ? 'Running…' : 'Loading Python (first time only, a few seconds)…');
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, { resolve: resolve as (r: unknown) => void, limit, onStatus });
    w.postMessage({ id, ...msg });
  });
}

export const runPy = (code: string, tests: Tests | null, onStatus: (s: string) => void) => post<PyResult>({ code, tests }, LIMIT, onStatus);

/** Where does a wrong answer split from a correct one? */
export async function findMistake(code: string, solution: string, tests: Tests, onStatus: (s: string) => void): Promise<Mistake> {
  const r = await post<Mistake | PyResult>({ code, solution, tests }, MISTAKE_LIMIT, (s) => onStatus(s === 'Running…' ? 'Comparing your code with a correct run…' : s));
  return 'mode' in r ? r : { mode: 'none', say: 'We could not compare this one. ' + (r.error ?? '') };
}
