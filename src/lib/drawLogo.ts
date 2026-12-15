// Draws the PapaCode logo (src/assets/logo.svg: blue tile, yellow glasses, eyes, curly-brace moustache) on a canvas.
// Used by the certificate and the "Share this step" image. x, y = top-left; size = width of the 64-unit grid.
const INK = '#1d1a16', BLUE = '#2f5f8f', YELLOW = '#ffd43b', CREAM = '#fffaf1';
const MOUSTACHE = 'M11 30C8 35 11 41 18 41C24 41 28 37 30 32C32 37 36 41 42 41C49 41 52 35 49 30';
const TEMPLES = 'M5.5 17L13 18M47 18L54.5 17', BRIDGE = 'M28.3 18Q30 15 31.7 18';

export function drawLogo(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y); g.scale(size / 64, size / 64);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = INK; g.beginPath(); g.roundRect(6, 6, 56, 56, 13); g.fill();
  g.fillStyle = BLUE; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(2, 2, 56, 56, 13); g.fill(); g.stroke();
  // glasses: ink outline first, then yellow frames
  const glasses = (col: string, w: number) => {
    g.strokeStyle = col;
    g.lineWidth = w * 0.8; g.stroke(new Path2D(TEMPLES));
    g.lineWidth = w; for (const cx of [21, 39]) { g.beginPath(); g.arc(cx, 19, 7.5, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = w * 0.85; g.stroke(new Path2D(BRIDGE));
  };
  glasses(INK, 6); glasses(YELLOW, 3);
  g.fillStyle = CREAM;
  for (const cx of [21, 39]) { g.beginPath(); g.arc(cx, 19, 2.8, 0, Math.PI * 2); g.fill(); }
  const m = new Path2D(MOUSTACHE);
  g.strokeStyle = INK; g.lineWidth = 9; g.stroke(m);
  g.strokeStyle = YELLOW; g.lineWidth = 5; g.stroke(m);
  g.strokeStyle = CREAM; g.lineWidth = 3.5; g.beginPath(); g.moveTo(26, 50); g.lineTo(34, 50); g.stroke();
  g.restore();
}
