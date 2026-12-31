// PapaCode service worker. The build (src/pwa/integration.mjs) writes it to dist/sw.js with
// `self.__PC = { version }` in front, so every deploy installs a fresh worker.
//
// - Pages: network first, so learners always get fresh lessons online; the cached copy is the
//   offline fallback (every page you open is kept, and "Save for offline" stores a whole course).
// - /_astro/* (hashed JS, CSS, fonts, the SQLite wasm): cache first, they never change.
// - Pyodide from jsDelivr (versioned URLs): cache first, so the practice editors and the
//   visualizer keep running Python offline once the engine has loaded or been saved.
// - Other same-origin files (lesson figures, daily/mock JSON, worker scripts): stale while revalidate.
// Cache names are shared with src/lib/offline.ts.
const PAGES = 'pc-pages', ASSETS = 'pc-assets', DATA = 'pc-data';
const PY_BASE = 'https://cdn.jsdelivr.net/pyodide/';
const PY = 'pc-python';
const KEEP = [PAGES, ASSETS, DATA, PY];
const SHELL = ['/offline/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pc-') && !KEEP.includes(k)) await caches.delete(k);
    // Hashed files from older builds stay: offline-saved pages may still point at them.
    await self.clients.claim();
  })());
});

const okToStore = (res) => res && res.ok && !res.redirected && (res.type === 'basic' || res.type === 'cors' || res.type === 'default');

async function fromCache(name, req) {
  return (await caches.open(name)).match(req, { ignoreSearch: name === PAGES, ignoreVary: true });
}

async function cacheFirst(name, req) {
  const hit = await fromCache(name, req);
  if (hit) return hit;
  const res = await fetch(req);
  if (okToStore(res)) (await caches.open(name)).put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, event) {
  const hit = await fromCache(DATA, req);
  const net = fetch(req).then(async (res) => {
    if (okToStore(res)) await (await caches.open(DATA)).put(req, res.clone());
    return res;
  });
  if (hit) { event.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

async function page(req, event) {
  const url = new URL(req.url);
  const key = url.origin + url.pathname;
  try {
    const res = await fetch(req);
    if (okToStore(res)) event.waitUntil(caches.open(PAGES).then((c) => c.put(key, res.clone())));
    return res;
  } catch (err) {
    const c = await caches.open(PAGES);
    const hit = (await c.match(key)) || (!key.endsWith('/') && (await c.match(key + '/'))) || (await c.match('/offline/'));
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname === '/sw.js' || url.pathname.startsWith('/og/') || /^\/api\/(ask|me|sync|challenge|auth|account|cert|support|count)(\/|$)/.test(url.pathname)) return;
    if (req.mode === 'navigate') return e.respondWith(page(req, e));
    if (url.pathname.startsWith('/_astro/')) return e.respondWith(cacheFirst(ASSETS, req));
    return e.respondWith(staleWhileRevalidate(req, e));
  }
  if (url.href.startsWith(PY_BASE)) return e.respondWith(cacheFirst(PY, req));
});
