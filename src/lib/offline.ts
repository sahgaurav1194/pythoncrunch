// "Save for offline": stores a course's pages, every hashed site file and (for Python courses)
// the Pyodide engine in the caches the service worker (src/pwa/sw.js) reads from.
// Loaded only when someone presses the button. Saved courses are listed in localStorage 'pc-offline'.
const PAGES = 'pc-pages', ASSETS = 'pc-assets', DATA = 'pc-data', PY = 'pc-python';
// Keep in step with BASE in public/practice/py-worker.mjs and public/visualize/viz-worker.mjs.
const PY_BASE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const PY_CORE = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const PY_FILES = ['/practice/py-worker.mjs', '/practice/harness.py', '/practice/mistake.py', '/visualize/viz-worker.mjs', '/visualize/tracer.py', '/visualize/pics.py'];

export type Saved = Record<string, { at: string; name?: string; pages: number; python?: boolean }>;

export function savedCourses(): Saved {
  try { return JSON.parse(localStorage.getItem('pc-offline') || '{}'); } catch { return {}; }
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

async function store(cache: Cache, url: string, force = false): Promise<Response | undefined> {
  if (!force && (await cache.match(url, { ignoreVary: true }))) return;
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok || res.redirected) throw new Error(`${url}: ${res.status}`);
  await cache.put(url, res.clone());
  return res;
}

/** Saves `pages` (same-origin paths) and everything they need. `onStep(done, total)` reports progress. */
export async function saveCourse(key: string, name: string, pages: string[], python: boolean, onStep: (done: number, total: number) => void) {
  if (!('caches' in window)) throw new Error('This browser cannot save pages for offline use.');
  navigator.storage?.persist?.().catch(() => {});
  const { assets } = await (await fetch('/offline-assets.json', { cache: 'no-cache' })).json() as { assets: string[] };
  const [pc, ac, dc, yc] = await Promise.all([PAGES, ASSETS, DATA, PY].map((n) => caches.open(n)));
  const figs = new Set<string>();
  const jobs: (() => Promise<unknown>)[] = [
    ...[...new Set(['/', '/offline/', ...pages])].map((p) => async () => {
      const res = await store(pc, p, true);
      const html = res ? await res.text() : '';
      for (const m of html.matchAll(/(?:src|href)="(\/figs\/[^"#?]+)"/g)) figs.add(m[1]);
    }),
    ...assets.map((a) => () => store(ac, a)),
    ...(python ? [...PY_FILES.map((f) => () => store(dc, f)), ...PY_CORE.map((f) => () => store(yc, PY_BASE + f))] : []),
  ];
  let done = 0, total = jobs.length, failed = 0;
  const run = async (job: () => Promise<unknown>) => { try { await job(); } catch { failed++; } onStep(++done, total); };
  await pool(jobs, 6, run);
  const more = [...figs].map((f) => () => store(dc, f));
  total += more.length;
  await pool(more, 6, run);
  if (failed > Math.max(2, total * 0.05)) throw new Error(`${failed} of ${total} files could not be saved. Check your connection and try again.`);
  const all = savedCourses();
  all[key] = { at: new Date().toISOString().slice(0, 10), name, pages: pages.length, ...(python ? { python: true } : {}) };
  try { localStorage.setItem('pc-offline', JSON.stringify(all)); } catch {}
  return { failed, total };
}

/** Removes a saved course's pages (the hub, other courses and shared files stay). */
export async function removeCourse(key: string, pages: string[]) {
  const pc = await caches.open(PAGES);
  await Promise.all(pages.map((p) => pc.delete(p, { ignoreSearch: true })));
  const all = savedCourses();
  delete all[key];
  try { localStorage.setItem('pc-offline', JSON.stringify(all)); } catch {}
}
