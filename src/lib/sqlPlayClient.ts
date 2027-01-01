// Page side of the SQL playground: starts the worker on the first run and stops queries that take too long.
import type { PlayRun } from './sqlPlay';

const LIMIT = 10_000; // ms of run time, counted once SQLite has loaded
let worker: Worker | null = null;
let ready = false;

/** `setup` is given when the tables must be fresh (first run, another database, reset). `lost`: the changes are gone. */
export function playSql(setup: string | undefined, sql: string, onStatus: (s: string) => void): Promise<PlayRun & { lost?: boolean }> {
  const w = (worker ??= new Worker(new URL('./sqlPlay.worker.ts', import.meta.url), { type: 'module' }));
  return new Promise((resolve) => {
    let timer = 0;
    const end = (r: PlayRun & { lost?: boolean }) => {
      clearTimeout(timer);
      if (r.lost) { w.terminate(); worker = null; ready = false; }
      resolve(r);
    };
    const start = () => {
      ready = true; onStatus('Running…');
      timer = window.setTimeout(() => end({ results: [], tables: [], lost: true, error: `Stopped after ${LIMIT / 1000} seconds.`, tip: 'Look for a join with no ON, or a recursive query with no end. The tables are back to the samples.' }), LIMIT);
    };
    const fail = (why: string) => end({ results: [], tables: [], lost: true, error: 'Could not load SQLite in this browser. ' + why });
    w.onmessage = (e) => {
      if (e.data.type === 'ready') start();
      else if (e.data.type === 'fail') fail(e.data.error);
      else end(e.data.run);
    };
    w.onerror = (e) => fail(e.message || 'Check your connection and try again.');
    if (ready) start(); else onStatus('Loading SQLite (first time only)…');
    w.postMessage({ setup, sql });
  });
}
