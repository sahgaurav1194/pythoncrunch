// SQL playground engine: runs a script statement by statement on one open database and describes its tables.
// Pure functions over a sql.js Database, so the browser worker, the page build and scripts/test_sql_play.mjs share them.
import type { Database } from 'sql.js';

export type PlayCell = string | number | null;
export interface PlayTable { name: string; view: boolean; cols: { name: string; type: string }[]; rows: PlayCell[][]; count: number | null }
/** One statement's outcome: a result set (`total` may exceed the rows kept), or what it changed. */
export type PlayResult = { cols: string[]; rows: PlayCell[][]; total: number } | { note: string };
export interface PlayRun { results: PlayResult[]; error?: string; tip?: string; tables: PlayTable[] }

export const MAX_ROWS = 200; // rows shown per result; the rest are only counted
const MAX_RESULTS = 20, MAX_TEXT = 500;

const cell = (v: unknown): PlayCell => {
  if (v instanceof Uint8Array) return `(${v.length} bytes)`;
  if (typeof v === 'string' && v.length > MAX_TEXT) return v.slice(0, MAX_TEXT) + '…';
  return v as PlayCell;
};
const quote = (n: string) => `"${n.replace(/"/g, '""')}"`;
const values = (db: Database, sql: string) => db.exec(sql)[0]?.values ?? [];

export function describe(db: Database): PlayTable[] {
  const names = values(db, "SELECT name, type FROM (SELECT * FROM sqlite_master UNION ALL SELECT * FROM sqlite_temp_master) WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'");
  return names.map(([n, type]) => {
    const name = String(n), view = type === 'view';
    try {
      return {
        name, view,
        cols: values(db, `PRAGMA table_info(${quote(name)})`).map((r) => ({ name: String(r[1]), type: String(r[2]) })),
        rows: values(db, `SELECT * FROM ${quote(name)} LIMIT 5`).map((r) => r.map(cell)),
        count: view ? null : Number(values(db, `SELECT COUNT(*) FROM ${quote(name)}`)[0][0]),
      };
    } catch { return { name, view, cols: [], rows: [], count: null }; } // e.g. a view whose table was dropped
  });
}

/** Plain-words help for the mistakes people bring from MySQL, PostgreSQL and SQL Server. */
function tipFor(error: string, sql: string, tables: PlayTable[]): string | undefined {
  const near = error.match(/near "(\w+)": syntax error/i)?.[1]?.toLowerCase();
  if (near && /^(show|describe|desc)$/.test(near) && new RegExp(`(^|;)\\s*${near}\\b`, 'i').test(sql)) return 'SHOW and DESCRIBE are MySQL commands. Here, open a table in the Tables list to see its columns.';
  if (/no such table/.test(error)) return tables.length ? `Tables you can use: ${tables.map((t) => t.name).join(', ')}.` : 'There are no tables left. Press Reset tables to bring the samples back.';
  if (/no such column/.test(error)) return 'Check the spelling in the Tables list. Text values need single quotes, like \'Mumbai\'.';
  if (/no such function/.test(error)) return 'This playground runs SQLite, so functions found only in MySQL, PostgreSQL or SQL Server are missing.';
  if (/\bselect\s+(distinct\s+)?top\s+\d/i.test(sql)) return 'TOP is SQL Server. Here, put LIMIT 5 at the end of the query.';
  if (/FOREIGN KEY constraint/.test(error)) return 'Another table points at this row, or the row you point at does not exist.';
  return undefined;
}

export function runScript(db: Database, sql: string): PlayRun {
  const results: PlayResult[] = [];
  let error: string | undefined;
  try {
    for (const st of db.iterateStatements(sql)) {
      const cols = st.getColumnNames();
      const rows: PlayCell[][] = [];
      let total = 0;
      try { while (st.step()) if (cols.length && ++total <= MAX_ROWS) rows.push(st.get().map(cell)); }
      catch (e) { st.free(); throw e; } // a half-read statement would keep its table locked
      if (cols.length) results.push({ cols, rows, total });
      else {
        const word = st.getSQL().replace(/^(\s|--.*(\n|$)|\/\*[\s\S]*?\*\/)+/, '').match(/^\w+/)?.[0].toUpperCase() ?? '';
        const n = db.getRowsModified();
        results.push({ note: /^(INSERT|UPDATE|DELETE|REPLACE|WITH)$/.test(word) ? `${word}: ${n} ${n === 1 ? 'row' : 'rows'} changed` : `${word}: done` });
      }
      if (results.length > MAX_RESULTS) results.shift();
    }
  } catch (e) { error = (e as Error).message; }
  const tables = describe(db);
  return { results, tables, ...(error ? { error, tip: tipFor(error, sql, tables) } : {}) };
}
