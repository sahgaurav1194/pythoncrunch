// Web Worker for the SQL playground: keeps one database open between runs, off the page's main thread,
// so a query that never ends can be stopped (src/lib/sqlPlayClient.ts terminates the worker).
import init, { type Database } from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import { describe, runScript } from './sqlPlay';

const engine = init({ locateFile: () => wasm });
let db: Database | null = null;
const post = (m: object) => (self as unknown as Worker).postMessage(m);

engine.then(() => post({ type: 'ready' }), (e) => post({ type: 'fail', error: String(e?.message ?? e) }));

self.onmessage = async (e: MessageEvent<{ setup?: string; sql?: string }>) => {
  const S = await engine, { setup, sql } = e.data;
  if (setup || !db) {
    db?.close();
    db = new S.Database();
    db.run('PRAGMA foreign_keys = ON;' + (setup ?? ''));
  }
  try { post({ type: 'done', run: sql ? runScript(db, sql) : { results: [], tables: describe(db) } }); }
  catch (err) { post({ type: 'done', run: { results: [], tables: [], error: (err as Error).message } }); }
};
