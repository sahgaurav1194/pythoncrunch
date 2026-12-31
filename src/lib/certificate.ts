// Draws a course certificate on a canvas (no library) and offers PNG download + LinkedIn links.
// Loaded only when a certificate is shown (see components/Certificate.astro). Paid certificates
// (worker/certs.ts) pass the server's id and date and get a public verify link at /verify/?id=.
import { hash } from './hash';
import { drawLogo } from './drawLogo';

const W = 1600, H = 1130;
const INK = '#1d1a16', CREAM = '#f7f1e6', BLUE = '#2f5f8f', YELLOW = '#ffd43b', MUTED = '#6b6257';
const FONT = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number) {
  while (size > 20) { g.font = `${weight} ${size}px ${FONT}`; if (g.measureText(text).width <= max) break; size -= 2; }
}

export function draw(name: string, course: string, date: Date, id: string, verified = false, test = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  // double frame
  g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(40, 40, W - 80, H - 80);
  g.strokeStyle = BLUE; g.lineWidth = 3; g.strokeRect(62, 62, W - 124, H - 124);
  // logo
  drawLogo(g, W / 2 - 46, 112, 96);
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = `800 34px ${FONT}`; g.fillText('PAPACODE', W / 2, 262);
  g.fillStyle = MUTED; g.font = `600 30px ${FONT}`; g.fillText('CERTIFICATE OF COMPLETION', W / 2, 330);
  g.fillText('This certifies that', W / 2, 430);
  g.fillStyle = INK; fit(g, name, 800, 84, W - 260); g.fillText(name, W / 2, 540);
  g.fillStyle = YELLOW; g.fillRect(W / 2 - 300, 568, 600, 10);
  g.fillStyle = MUTED; g.font = `600 30px ${FONT}`; g.fillText('completed every chapter of the course', W / 2, 650);
  g.fillStyle = BLUE; fit(g, course, 800, 64, W - 260); g.fillText(course, W / 2, 740);
  g.fillStyle = MUTED; g.font = `500 26px ${FONT}`;
  g.fillText('short animated chapters with a takeaway and an interview angle in every step', W / 2, 800);
  const when = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  g.font = `700 28px ${FONT}`; g.fillStyle = INK;
  g.textAlign = 'left'; g.fillText(when, 140, 960);
  g.textAlign = 'right'; g.fillText(verified ? `papacode.dev/verify/?id=${id}` : 'papacode.dev', W - 140, 960);
  g.font = `500 22px ${FONT}`; g.fillStyle = MUTED;
  g.textAlign = 'left'; g.fillText('Date', 140, 1000);
  g.textAlign = 'right'; g.fillText(`Certificate ID ${id}`, W - 140, 1000);
  if (test) { g.textAlign = 'center'; g.fillStyle = '#c0392b'; g.font = `800 30px ${FONT}`; g.fillText('TEST PAYMENT · NOT A REAL CERTIFICATE', W / 2, 870); }
  return c;
}

export function makeCertificate(out: HTMLElement, o: { name: string; course: string; key: string; id?: string; issued?: number; celebrate?: boolean; test?: boolean }) {
  const now = o.issued ? new Date(o.issued) : new Date();
  const id = o.id || 'PC-' + hash(`${o.key}|${o.name}|${now.toISOString().slice(0, 10)}`).toString(36).toUpperCase();
  const canvas = draw(o.name, o.course, now, id, !!o.id, !!o.test);
  const png = canvas.toDataURL('image/png');
  const url = o.id ? `https://papacode.dev/verify/?id=${o.id}` : `https://papacode.dev/${o.key}/`;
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
  if (o.id) links.innerHTML += `<a class="pill" target="_blank" rel="noopener" href="${url}">Verify link</a>`;
  out.append(img, links, tip); out.hidden = false;
  if (o.celebrate !== false) import('./confetti').then((m) => m.confetti());
}
