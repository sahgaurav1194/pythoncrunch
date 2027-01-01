// Python visualizer (/python/visualize/): share links and the in-browser tracer.
// The tracer is public/visualize/tracer.py (the same one the lesson build uses), run in Pyodide inside
// public/visualize/viz-worker.mjs. Pyodide loads from the jsDelivr CDN on the first Visualize only.
import type { Frame, FramePic } from '../components/types';

export const VIZ_PATH = '/python/visualize/';

/** Code <-> URL hash (#code=<base64url of UTF-8>). Works in the browser and at build time. */
export function encodeCode(code: string): string {
  let bin = '';
  new TextEncoder().encode(code).forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeCode(s: string): string | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch { return null; }
}
export const vizHref = (code: string) => `${VIZ_PATH}#code=${encodeCode(code.replace(/\n$/, ''))}`;

export interface VizResult { frames: Frame[]; error: string | null; pic?: FramePic | null }

const LIMIT = 10_000; // ms of run time (after packages load) before we stop the worker
let worker: Worker | null = null;
let ready = false;
let seq = 0;
const pending = new Map<number, { resolve: (r: VizResult) => void; onStatus: (s: string) => void; timer?: number }>();

function finishAll(r: VizResult) {
  pending.forEach((p) => { clearTimeout(p.timer); p.resolve(r); });
  pending.clear();
}

function getWorker() {
  if (worker) return worker;
  const w = new Worker('/visualize/viz-worker.mjs', { type: 'module' });
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'ready') { ready = true; pending.forEach((p) => p.onStatus('Running…')); return; }
    if (m.type === 'fail') { finishAll({ frames: [], error: 'Could not load Python in this browser: ' + m.error }); return; }
    const p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'start') {
      p.onStatus('Running…');
      p.timer = window.setTimeout(() => {
        w.terminate(); worker = null; ready = false;
        finishAll({ frames: [], error: `Stopped after ${LIMIT / 1000} seconds. Is there an infinite loop or a very slow step?` });
      }, LIMIT);
    } else if (m.type === 'done') {
      clearTimeout(p.timer); pending.delete(m.id); p.resolve(m.result);
    }
  };
  worker = w;
  return w;
}

export function visualize(code: string, onStatus: (s: string) => void): Promise<VizResult> {
  const w = getWorker();
  onStatus(ready ? 'Running…' : 'Loading Python (first time only, a few seconds)…');
  return new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, { resolve, onStatus });
    w.postMessage({ id, code });
  });
}
