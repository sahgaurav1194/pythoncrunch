// Records the home page clip (src/components/ChapterClip.astro) from the real chapter player: step 2 of "Lists" (a free chapter: the link must open without signing in),
// frame by frame, so it always shows what the site shows. Writes public/clips/chapter{,-phone}.{mp4,webp}.
// Usage: npm run build, serve dist/ (npx astro preview --port 4399), then node scripts/clip.mjs [http://localhost:4399]
// Needs Playwright with Chromium, and ffmpeg.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.argv[2] || 'http://localhost:4399', FPS = 20, HOLD = 1.5, OUT = 'public/clips';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
async function record(name, width, height, scale, paneH) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.addInitScript(() => { sessionStorage.setItem('pc-hello', '1'); localStorage.setItem('pc-sale-x', '9e15'); });
  await page.goto(`${BASE}/python/lists/#step-2`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `body * { visibility: hidden } .stage, .stage *:not(.sr) { visibility: visible }
    .stage { position: fixed !important; inset: 0; z-index: 999; border: 0 !important; border-radius: 0 !important; overflow: hidden; margin: 0 !important }
    .stage-tools, .controls, .cards, .up-next, .step-anim .explain { display: none !important }
    .step-anim { animation: none !important } .panes { min-height: ${paneH}px } .memory { min-width: 0 !important }` });
  await page.waitForFunction(() => /2 \/ 6/.test(document.querySelector('.kicker')?.textContent || ''));
  const dir = mkdtempSync(join(tmpdir(), 'clip-')); let n = 0;
  const shot = async (repeat = 1) => { const b = await page.screenshot(); for (let i = 0; i < repeat; i++) writeFileSync(join(dir, `${String(n++).padStart(4, '0')}.png`), b); };
  const seen = await page.evaluateHandle(() => new WeakSet());
  // Moves every new animation by hand, so each video frame is exact however slow the screenshots are.
  const settle = async () => {
    for (let t = 0; t <= 700; t += 1000 / FPS) {
      await page.evaluate(([ms, old]) => document.getAnimations().forEach((a) => { if (old.has(a)) return; a.pause(); a.currentTime = Math.min(ms, a.effect.getComputedTiming().endTime); }), [t, seen]);
      await shot();
    }
    await page.evaluate((old) => document.getAnimations().forEach((a) => { old.add(a); try { a.finish(); } catch {} }), seen);
    await shot(HOLD * FPS);
  };
  await settle();
  for (let i = 0; i < 20; i++) {
    const right = page.locator('.guess-choices button', { hasText: '[75, 85, 92, 60]' }).first();
    const next = page.locator('.controls .next');
    if (await right.count()) { await shot(FPS); await right.evaluate((b) => b.click()); await page.waitForTimeout(100); await shot(FPS / 2); await page.waitForTimeout(800); }
    else {
      const [at, all] = (await page.locator('.count').textContent()).split('/').map(Number);
      if (at >= 10 || at === all) break; // the last frame of step 2
      await next.evaluate((b) => b.click()); await page.waitForTimeout(60);
    }
    await settle();
  }
  await shot(FPS);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', join(dir, '%04d.png'), '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${OUT}/${name}.mp4`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, `${String(n - 1).padStart(4, '0')}.png`), '-quality', '80', `${OUT}/${name}.webp`]);
  rmSync(dir, { recursive: true }); await page.close();
  console.log(name, (n / FPS).toFixed(1) + ' s');
}
await Promise.all([record('chapter', 960, 600, 1.5, 470), record('chapter-phone', 390, 680, 2, 0)]);
await browser.close();
