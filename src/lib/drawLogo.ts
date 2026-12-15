// Draws the PapaCode logo (src/assets/logo.svg: blue tile, eyes, curly-brace moustache) on a canvas.
// Used by the certificate and the "Share this step" image. x, y = top-left; size = width of the 64-unit grid.
const INK = '#1d1a16', BLUE = '#2f5f8f', YELLOW = '#ffd43b', CREAM = '#fffaf1';
const MOUSTACHE = 'M11 28C8 33 11 39 18 39C24 39 28 35 30 30C32 35 36 39 42 39C49 39 52 33 49 28';

export function drawLogo(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  g.save();
  g.translate(x, y); g.scale(size / 64, size / 64);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = INK; g.beginPath(); g.roundRect(6, 6, 56, 56, 13); g.fill();
  g.fillStyle = BLUE; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(2, 2, 56, 56, 13); g.fill(); g.stroke();
  g.fillStyle = CREAM;
  for (const cx of [21, 39]) { g.beginPath(); g.arc(cx, 21, 3.6, 0, Math.PI * 2); g.fill(); }
  const m = new Path2D(MOUSTACHE);
  g.strokeStyle = INK; g.lineWidth = 9; g.stroke(m);
  g.strokeStyle = YELLOW; g.lineWidth = 5; g.stroke(m);
  g.strokeStyle = CREAM; g.lineWidth = 3.5; g.beginPath(); g.moveTo(26, 49); g.lineTo(34, 49); g.stroke();
  g.restore();
}
