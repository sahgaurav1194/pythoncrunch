// A tiny confetti burst (no library): one fixed canvas, ~90 paper bits, gone after ~1.8 s.
// Load it lazily: `import('../lib/confetti').then((m) => m.confetti())`. Skipped for prefers-reduced-motion.
const COLORS = ['#3776ab', '#ffd43b', '#7fb685', '#e07a5f', '#9b8ec4'];

export function confetti(x = 0.5, y = 0.35) {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
  document.body.appendChild(c);
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const bits = Array.from({ length: 90 }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = 7 + Math.random() * 7;
    return { x: W * x, y: H * y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, s: 5 + Math.random() * 5,
      col: COLORS[(Math.random() * COLORS.length) | 0], spin: (Math.random() - 0.5) * 0.4 };
  });
  const t0 = performance.now();
  const tick = (t: number) => {
    const k = (t - t0) / 1800;
    g.clearRect(0, 0, W, H);
    if (k >= 1) { c.remove(); return; }
    g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    for (const b of bits) {
      b.vy += 0.32; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.spin;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.col;
      g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2 * Math.abs(Math.cos(b.r * 2)) + 1);
      g.restore();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

