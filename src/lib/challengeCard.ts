// Daily 5 share card: a 1080x1080 PNG of today's result grid (no answers on it). Loaded only on click.
import { drawLogo } from './drawLogo';
const S = 1080, PAD = 64;
const INK = '#1d1a16', CREAM = '#f7f1e6', PANEL = '#fffaf1', BLUE = '#2f5f8f', GREEN = '#6aa84f', RED = '#d9634c', GREY = '#d8d0c2', MUTED = '#6b6257';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

export type Result = { n: number; marks: (boolean | null)[]; ms: number; streak: number };
export const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const shareText = (r: Result) =>
  `PapaCode Daily 5 #${r.n}: ${r.marks.filter(Boolean).length}/5 in ${fmt(r.ms)}\n${r.marks.map((m) => (m ? '🟩' : m === false ? '🟥' : '⬜')).join('')}${r.streak > 1 ? ` 🔥${r.streak}` : ''}\nhttps://papacode.dev/daily/`;

function draw(r: Result): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = CREAM; g.fillRect(0, 0, S, S);
  g.fillStyle = INK; g.beginPath(); g.roundRect(PAD + 10, PAD + 10, S - 2 * PAD, S - 2 * PAD, 32); g.fill();
  g.fillStyle = PANEL; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(PAD, PAD, S - 2 * PAD, S - 2 * PAD, 32); g.fill(); g.stroke();
  drawLogo(g, PAD + 44, PAD + 44, 84);
  g.fillStyle = BLUE; g.font = `800 34px ${MONO}`; g.fillText('PapaCode', PAD + 150, PAD + 82);
  g.fillStyle = MUTED; g.font = `600 26px ${MONO}`; g.fillText(`Daily 5 · #${r.n}`, PAD + 150, PAD + 118);
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = `800 150px ${MONO}`; g.fillText(`${r.marks.filter(Boolean).length}/5`, S / 2, 440);
  const box = 132, gap = 22, x0 = (S - (5 * box + 4 * gap)) / 2;
  r.marks.forEach((m, k) => {
    g.fillStyle = m ? GREEN : m === false ? RED : GREY;
    g.beginPath(); g.roundRect(x0 + k * (box + gap), 500, box, box, 18); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = `800 64px ${MONO}`; g.fillText(m ? '✓' : m === false ? '✗' : '–', x0 + k * (box + gap) + box / 2, 590);
  });
  g.fillStyle = INK; g.font = `700 40px ${MONO}`;
  g.fillText(`⏱ ${fmt(r.ms)}${r.streak > 1 ? `   🔥 ${r.streak}-day streak` : ''}`, S / 2, 740);
  g.fillStyle = MUTED; g.font = `600 28px ${MONO}`; g.fillText('5 interview questions · 5 minutes · every day', S / 2, 830);
  g.fillStyle = BLUE; g.font = `800 32px ${MONO}`; g.fillText('papacode.dev/daily', S / 2, S - PAD - 50);
  return c;
}

export async function shareCard(r: Result) {
  await document.fonts?.load(`800 20px "JetBrains Mono"`).catch(() => {});
  const blob: Blob = await new Promise((ok) => draw(r).toBlob((b) => ok(b!), 'image/png'));
  const file = new File([blob], `papacode-daily-${r.n}.png`, { type: 'image/png' });
  const text = shareText(r);
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const dlg = document.createElement('dialog');
  dlg.className = 'share-dlg';
  const href = URL.createObjectURL(blob), url = 'https://papacode.dev/daily/';
  dlg.innerHTML = `<img alt="Share card of today's Daily 5 result" src="${href}"><div class="pills">`
    + `<a class="pill" download="${file.name}" href="${href}">⬇ Download PNG</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">WhatsApp</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}">LinkedIn</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(text)}">X</a>`
    + `<button type="button" class="pill" data-close>Close</button></div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('[data-close]')!.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { URL.revokeObjectURL(href); dlg.remove(); });
  dlg.showModal();
}
