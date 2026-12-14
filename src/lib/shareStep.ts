// "Share this step": draws the current animation frame as a 1200x675 PNG card (no library, no server).
// SVG visuals (diagrams, Python memory) are copied with their computed styles and drawn as an image; code,
// output, variables and SQL results are read from the DOM and drawn as text. Loaded only on click (PlayerShell).
const W = 1200, H = 675, PAD = 40;
const INK = '#1d1a16', CREAM = '#f7f1e6', PANEL = '#fffaf1', BLUE = '#2f5f8f', YELLOW = '#ffd43b', MUTED = '#6b6257';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
const PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];

function svgImage(svg: SVGSVGElement): Promise<{ img: HTMLImageElement; w: number; h: number }> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = [svg, ...svg.querySelectorAll('*')], dst = [clone, ...clone.querySelectorAll('*')];
  src.forEach((el, k) => {
    const cs = getComputedStyle(el), d = dst[k] as SVGElement;
    const own = (el as SVGElement).style;
    d.removeAttribute('class');
    // inline transforms (diagram boxes are placed with style="transform: translate(...)") are kept as they are
    const keep = ['transform', 'transform-origin', 'transform-box'].filter((p) => own?.getPropertyValue(p)).map((p) => `${p}:${own.getPropertyValue(p)}`);
    d.setAttribute('style', [...PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`), ...keep].join(';'));
  });
  clone.querySelectorAll('.d-measure, [visibility="hidden"]').forEach((n) => n.remove());
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const w = vb?.width || r.width, h = vb?.height || r.height;
  clone.setAttribute('width', String(w)); clone.setAttribute('height', String(h));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  return new Promise((ok, no) => { const img = new Image(); img.onload = () => ok({ img, w, h }); img.onerror = no; img.src = url; });
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = PANEL) {
  g.fillStyle = INK; g.beginPath(); g.roundRect(x + 4, y + 4, w, h, 12); g.fill();
  g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); g.stroke();
}
function title(g: CanvasRenderingContext2D, t: string, x: number, y: number) { g.fillStyle = MUTED; g.font = `700 13px ${MONO}`; g.fillText(t, x, y); }

/** Text panes of the current frame: code lines (current line marked), then output / vars / result rows. */
function textPanes(root: HTMLElement) {
  const code = [...root.querySelectorAll<HTMLElement>('pre.code .ln')].map((ln) => ({ t: ln.lastElementChild?.textContent ?? '', cur: ln.classList.contains('cur') }));
  const out = (root.querySelector<HTMLElement>('pre.output')?.innerText ?? '').trim().split('\n').slice(-6);
  const vars = [...root.querySelectorAll<HTMLElement>('.vars li')].map((li) => `${li.querySelector('b')?.textContent ?? ''}: ${li.querySelector('.var-t')?.textContent ?? ''} ${(li.querySelector('.var-v')?.textContent ?? '').split('\n')[0]}`);
  const table = root.querySelector('.sqltable table');
  const rows = table ? [...table.querySelectorAll('tr')].slice(0, 9).map((tr) => [...tr.children].map((c) => (c.textContent ?? '').slice(0, 14)).join(' │ ')) : [];
  const say = root.querySelector<HTMLElement>('.say')?.innerText ?? '';
  return { code, out, vars, rows, say };
}

export async function shareStep(root: HTMLElement, meta: { course: string; lesson: string; step: string; n: string; takeaway: string; url: string }) {
  await document.fonts?.ready;
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
  const g = c.getContext('2d')!; g.scale(2, 2);
  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  // header
  g.fillStyle = BLUE; g.beginPath(); g.roundRect(PAD, 30, 44, 44, 10); g.fill();
  g.strokeStyle = YELLOW; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(PAD + 12, 42); g.lineTo(PAD + 21, 51); g.lineTo(PAD + 12, 60); g.stroke();
  g.beginPath(); g.moveTo(PAD + 25, 63); g.lineTo(PAD + 34, 63); g.stroke();
  g.fillStyle = INK; g.font = `800 24px ${MONO}`; g.fillText(meta.lesson.slice(0, 60), PAD + 60, 52);
  g.fillStyle = MUTED; g.font = `600 16px ${MONO}`; g.fillText(`${meta.course} · Step ${meta.n}: ${meta.step}`.slice(0, 100), PAD + 60, 76);
  // body
  const top = 100, bh = 400, svg = root.querySelector<SVGSVGElement>('svg.scene, svg.memory');
  const t = textPanes(root);
  const hasText = t.code.length > 0;
  const left = { x: PAD, w: hasText ? (svg || t.vars.length || t.rows.length ? 560 : W - 2 * PAD) : 0 };
  if (hasText) {
    box(g, left.x, top, left.w, bh);
    title(g, root.querySelector('.sqltable') ? 'QUERY' : 'CODE', left.x + 16, top + 26);
    g.font = `500 15px ${MONO}`;
    const lines = t.code.slice(0, 14);
    lines.forEach((l, k) => {
      const y = top + 52 + k * 21;
      if (l.cur) { g.fillStyle = YELLOW; g.fillRect(left.x + 8, y - 15, left.w - 16, 20); }
      g.fillStyle = l.cur ? INK : '#3b352e'; g.fillText((l.cur ? '➜ ' : '  ') + l.t.slice(0, 58), left.x + 14, y);
    });
    const oy = top + 52 + lines.length * 21 + 14;
    if (t.out.join('').trim() && oy < top + bh - 40) {
      title(g, 'OUTPUT', left.x + 16, oy);
      g.fillStyle = INK; g.font = `600 15px ${MONO}`;
      t.out.slice(0, Math.floor((top + bh - oy - 16) / 20)).forEach((o, k) => g.fillText(o.slice(0, 58), left.x + 16, oy + 22 + k * 20));
    }
  }
  const rx = hasText ? left.x + left.w + 24 : PAD, rw = W - PAD - rx;
  if (svg || t.vars.length || t.rows.length || !hasText) {
    box(g, rx, top, rw, bh);
    if (svg) {
      title(g, svg.classList.contains('memory') ? 'MEMORY: NAMES → OBJECTS' : 'DIAGRAM', rx + 16, top + 26);
      try {
        const { img, w, h } = await svgImage(svg);
        const s = Math.min((rw - 32) / w, (bh - (t.say && !hasText ? 110 : 56)) / h);
        g.drawImage(img, rx + (rw - w * s) / 2, top + 40, w * s, h * s);
      } catch { /* leave the pane empty rather than fail */ }
      if (t.say && !hasText) {
        g.fillStyle = INK; g.font = `600 16px ${MONO}`;
        wrap(g, t.say, rw - 40).slice(0, 3).forEach((l, k) => g.fillText(l, rx + 20, top + bh - 66 + k * 21));
      }
    } else {
      const list = t.rows.length ? t.rows : t.vars;
      title(g, t.rows.length ? 'RESULT' : 'VARIABLES', rx + 16, top + 26);
      g.fillStyle = INK; g.font = `500 15px ${MONO}`;
      list.slice(0, 16).forEach((l, k) => g.fillText(l.slice(0, 60), rx + 16, top + 54 + k * 21));
    }
  }
  // takeaway
  box(g, PAD, top + bh + 22, W - 2 * PAD, 120, '#fff3c4');
  title(g, 'TAKEAWAY', PAD + 16, top + bh + 48);
  g.fillStyle = INK; g.font = `700 18px ${MONO}`;
  wrap(g, meta.takeaway.replace(/`/g, ''), W - 2 * PAD - 32).slice(0, 3).forEach((l, k) => g.fillText(l, PAD + 16, top + bh + 76 + k * 24));
  g.fillStyle = BLUE; g.font = `800 15px ${MONO}`; g.textAlign = 'right';
  g.fillText(meta.url.replace(/^https?:\/\//, ''), W - PAD, H - 10);
  return c;
}

/** Make the image and share it (phone share sheet) or show it with Download / Copy link. */
export async function share(root: HTMLElement, meta: Parameters<typeof shareStep>[1]) {
  const canvas = await shareStep(root, meta);
  const blob: Blob = await new Promise((ok) => canvas.toBlob((b) => ok(b!), 'image/png'));
  const file = new File([blob], `papacode-${meta.url.split('/').filter(Boolean).slice(-1)[0]}-step${meta.n}.png`, { type: 'image/png' });
  const text = `${meta.lesson}, step ${meta.n}: ${meta.takeaway.replace(/`/g, '')}`;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: meta.lesson, text, url: meta.url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const dlg = document.createElement('dialog');
  dlg.className = 'share-dlg';
  const href = URL.createObjectURL(blob);
  dlg.innerHTML = `<img alt="Image of this step" src="${href}"><div class="pills">`
    + `<a class="pill" download="${file.name}" href="${href}">⬇ Download PNG</a>`
    + `<button type="button" class="pill" data-copy>Copy link</button>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(meta.url)}">LinkedIn</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(text.slice(0, 200))}&url=${encodeURIComponent(meta.url)}">X</a>`
    + `<button type="button" class="pill" data-close>Close</button></div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('[data-close]')!.addEventListener('click', () => dlg.close());
  dlg.querySelector('[data-copy]')!.addEventListener('click', (e) => {
    navigator.clipboard?.writeText(meta.url).then(() => ((e.target as HTMLElement).textContent = 'Copied ✓'));
  });
  dlg.addEventListener('close', () => { URL.revokeObjectURL(href); dlg.remove(); });
  dlg.showModal();
}
