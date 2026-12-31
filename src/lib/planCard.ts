// "Share card" for a job-posting study plan: a 1200x630 PNG drawn on a canvas (no library, no server).
// Loaded only on click from src/lib/planView.ts. Uses the same dialog as "Share this step" (.share-dlg).
import { drawLogo } from './drawLogo';
import type { Plan, Saved } from './planner';
const W = 1200, H = 630, PAD = 56;
const INK = '#1d1a16', CREAM = '#f7f1e6', PANEL = '#fffaf1', BLUE = '#2f5f8f', YELLOW = '#ffd43b', MUTED = '#6b6257';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

function fit(g: CanvasRenderingContext2D, text: string, max: number, size: number, weight = 800) {
  let s = size;
  do { g.font = `${weight} ${s}px ${MONO}`; } while (g.measureText(text).width > max && (s -= 2) > 20);
  return text;
}

export function drawPlan(s: Saved, plan: Plan, skills: string[]): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  g.fillStyle = INK; g.beginPath(); g.roundRect(PAD + 8, PAD + 8, W - 2 * PAD, H - 2 * PAD, 24); g.fill();
  g.fillStyle = PANEL; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(PAD, PAD, W - 2 * PAD, H - 2 * PAD, 24); g.fill(); g.stroke();
  drawLogo(g, PAD + 32, PAD + 30, 64);
  g.fillStyle = BLUE; g.font = `800 22px ${MONO}`; g.fillText('PapaCode', PAD + 112, PAD + 60);
  g.fillStyle = MUTED; g.font = `600 18px ${MONO}`; g.fillText('My study plan', PAD + 112, PAD + 86);
  g.fillStyle = INK;
  g.fillText(fit(g, `My ${s.w}-week plan for`, W - 2 * PAD - 64, 34, 700), PAD + 32, PAD + 168);
  g.fillText(fit(g, s.t, W - 2 * PAD - 64, 56), PAD + 32, PAD + 236);
  // skill chips
  g.font = `700 20px ${MONO}`;
  let x = PAD + 32, y = PAD + 290;
  for (const k of skills.slice(0, 10)) {
    const w = g.measureText(k).width + 32;
    if (x + w > W - PAD - 32) { x = PAD + 32; y += 50; if (y > PAD + 340) break; }
    g.fillStyle = YELLOW; g.beginPath(); g.roundRect(x, y, w, 38, 19); g.fill(); g.stroke();
    g.fillStyle = INK; g.fillText(k, x + 16, y + 26);
    x += w + 12;
  }
  g.fillStyle = MUTED; g.font = `600 20px ${MONO}`;
  g.fillText(`${plan.total} short animated chapters · ${s.h} h a week`, PAD + 32, H - PAD - 34);
  g.fillStyle = BLUE; g.font = `800 20px ${MONO}`; g.textAlign = 'right';
  g.fillText('papacode.dev/plan', W - PAD - 32, H - PAD - 34);
  return c;
}

/** Share the card (phone share sheet) or show it with Download / LinkedIn / X. Returns a status line. */
export async function sharePlan(s: Saved, plan: Plan, skills: string[], url: string): Promise<string> {
  await document.fonts?.load(`800 20px "JetBrains Mono"`).catch(() => {});
  const blob: Blob = await new Promise((ok) => drawPlan(s, plan, skills).toBlob((b) => ok(b!), 'image/png'));
  const file = new File([blob], 'papacode-study-plan.png', { type: 'image/png' });
  const text = `My ${s.w}-week study plan for ${s.t}, built from the job posting on PapaCode:`;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'My study plan', text, url }); return ''; } catch (e) { if ((e as Error).name === 'AbortError') return ''; }
  }
  const dlg = document.createElement('dialog');
  dlg.className = 'share-dlg';
  const href = URL.createObjectURL(blob);
  dlg.innerHTML = `<img alt="Share card of this plan" src="${href}"><div class="pills">`
    + `<a class="pill" download="${file.name}" href="${href}">⬇ Download PNG</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}">LinkedIn</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}">X</a>`
    + `<button type="button" class="pill" data-close>Close</button></div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('[data-close]')!.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { URL.revokeObjectURL(href); dlg.remove(); });
  dlg.showModal();
  return '';
}
