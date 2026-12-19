// Ticks for the /companies/ pages: marks [data-key] links whose lesson is finished and fills [data-keys] progress bars,
// from localStorage 'pc-progress'. Re-runs when Base.astro's window.pcPaint runs (after a signed-in sync).
const paint = () => {
  let done: Record<string, 1> = {};
  try { done = JSON.parse(localStorage.getItem('pc-progress') || '{}').done || {}; } catch {}
  document.querySelectorAll<HTMLElement>('[data-key]').forEach((el) => el.classList.toggle('done', !!done[el.dataset.key!]));
  document.querySelectorAll<HTMLElement>('[data-keys]').forEach((el) => {
    const ks = el.dataset.keys!.split(' ').filter(Boolean), n = ks.filter((k) => done[k]).length;
    const bar = el.querySelector<HTMLElement>('i'), txt = el.querySelector<HTMLElement>('.co-pct');
    if (bar) bar.style.width = `${ks.length ? (n / ks.length) * 100 : 0}%`;
    if (txt) txt.textContent = n ? `${n} of ${ks.length} topics done` : `${ks.length} topics to prepare`;
  });
};
const w = window as unknown as { pcPaint?: () => void };
const base = w.pcPaint;
w.pcPaint = () => { base?.(); paint(); };
paint();
