// Draws a course certificate on a canvas (no library, no server) and offers PNG download + LinkedIn links.
// Loaded only when the learner presses "Make my certificate" (see components/Certificate.astro).
import { hash } from './hash';

const W = 1600, H = 1130;
const INK = '#1d1a16', CREAM = '#f7f1e6', BLUE = '#2f5f8f', YELLOW = '#ffd43b', MUTED = '#6b6257';
const FONT = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number) {
  while (size > 20) { g.font = `${weight} ${size}px ${FONT}`; if (g.measureText(text).width <= max) break; size -= 2; }
}

export function draw(name: string, course: string, date: Date, id: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  // double frame
  g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(40, 40, W - 80, H - 80);
  g.strokeStyle = BLUE; g.lineWidth = 3; g.strokeRect(62, 62, W - 124, H - 124);
  // logo
  g.fillStyle = INK; g.beginPath(); g.roundRect(W / 2 - 40, 120, 84, 84, 18); g.fill();
  g.fillStyle = BLUE; g.beginPath(); g.roundRect(W / 2 - 44, 116, 84, 84, 18); g.fill(); g.stroke();
  g.strokeStyle = YELLOW; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(W / 2 - 25, 140); g.lineTo(W / 2 - 8, 156); g.lineTo(W / 2 - 25, 172); g.stroke();
  g.beginPath(); g.moveTo(W / 2 + 2, 176); g.lineTo(W / 2 + 22, 176); g.stroke();
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = `800 34px ${FONT}`; g.fillText('PAPACODE', W / 2, 262);
  g.fillStyle = MUTED; g.font = `600 30px ${FONT}`; g.fillText('CERTIFICATE OF COMPLETION', W / 2, 330);
  g.fillText('This certifies that', W / 2, 430);
  g.fillStyle = INK; fit(g, name, 800, 84, W - 260); g.fillText(name, W / 2, 540);
  g.fillStyle = YELLOW; g.fillRect(W / 2 - 300, 568, 600, 10);
  g.fillStyle = MUTED; g.font = `600 30px ${FONT}`; g.fillText('completed every lesson of', W / 2, 650);
  g.fillStyle = BLUE; fit(g, course, 800, 64, W - 260); g.fillText(course, W / 2, 740);
  g.fillStyle = MUTED; g.font = `500 26px ${FONT}`;
  g.fillText('short animated lessons with a takeaway and an interview angle in every step', W / 2, 800);
  const when = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  g.font = `700 28px ${FONT}`; g.fillStyle = INK;
  g.textAlign = 'left'; g.fillText(when, 140, 960);
  g.textAlign = 'right'; g.fillText('papacode.dev', W - 140, 960);
  g.font = `500 22px ${FONT}`; g.fillStyle = MUTED;
  g.textAlign = 'left'; g.fillText('Date', 140, 1000);
  g.textAlign = 'right'; g.fillText(`Certificate ID ${id}`, W - 140, 1000);
  return c;
}

export function makeCertificate(out: HTMLElement, o: { name: string; course: string; key: string }) {
  const now = new Date();
  const id = 'PC-' + hash(`${o.key}|${o.name}|${now.toISOString().slice(0, 10)}`).toString(36).toUpperCase();
  const canvas = draw(o.name, o.course, now, id);
  const png = canvas.toDataURL('image/png');
  const url = `https://papacode.dev/${o.key}/`;
  const add = new URL('https://www.linkedin.com/profile/add');
  add.search = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME', name: o.course, organizationName: 'PapaCode',
    issueYear: String(now.getFullYear()), issueMonth: String(now.getMonth() + 1), certUrl: url, certId: id,
  }).toString();
  const share = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  const file = `papacode-${o.key}-certificate.png`;
  out.innerHTML = '';
  const img = new Image(); img.src = png; img.alt = `${o.course} certificate for ${o.name}`; img.className = 'cert-img';
  const links = document.createElement('div'); links.className = 'pills cert-links';
  links.innerHTML = `<a class="pill" download="${file}" href="${png}">⬇ Download PNG</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="${add}">Add to LinkedIn profile</a>`
    + `<a class="pill" target="_blank" rel="noopener" href="${share}">Share on LinkedIn</a>`;
  const tip = document.createElement('p'); tip.className = 'cert-tip';
  tip.textContent = 'Tip: download the PNG first, then attach it to your LinkedIn post.';
  out.append(img, links, tip); out.hidden = false;
  import('./confetti').then((m) => m.confetti());
}
