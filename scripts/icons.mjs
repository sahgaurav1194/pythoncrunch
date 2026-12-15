// Draws the app icons (PWA manifest, iOS home screen, Play Store, Android TWA res/) from src/assets/logo.svg.
// Run after changing the logo: node scripts/icons.mjs  (writes public/icons/*.png and android/app/src/main/res/*/*.png)
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const BLUE = '#2f5f8f';
// "any" icon: the header logo itself (blue tile with a dark offset shadow) on transparency.
const any = readFileSync(new URL('../src/assets/logo.svg', import.meta.url), 'utf8');
// The face (glasses + eyes + brace moustache + mouth), centred near (30, 31) on the 64-unit grid.
const face = any.match(/<g class="face">[\s\S]*?<\/g>/)[0];
// Full-bleed icon for maskable, Play Store, iOS and Android shortcuts: blue square, face inside the 80% safe circle.
const full = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${BLUE}"/><g transform="translate(32 32) scale(${scale}) translate(-30 -31)">${face}</g></svg>`;

const render = (svg, size) => new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
const png = (svg, size, name) => writeFileSync(new URL(name, out), render(svg, size));
png(any, 192, 'icon-192.png');
png(any, 512, 'icon-512.png');
png(full(0.88), 512, 'maskable-512.png');
png(full(0.88), 192, 'maskable-192.png');
png(full(1.05), 180, 'apple-touch-icon.png');
png(full(1.05), 512, 'play-512.png');

// Android TWA resources (same sizes Bubblewrap generated): launcher + splash = "any", maskable + shortcuts = full bleed.
const res = new URL('../android/app/src/main/res/', import.meta.url);
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const put = (dir, name, svg, size) => {
  const d = new URL(`${dir}/`, res);
  if (existsSync(d)) writeFileSync(new URL(name, d), render(svg, Math.round(size)));
};
for (const [k, m] of Object.entries(dens)) {
  put(`mipmap-${k}`, 'ic_launcher.png', any, 48 * m);
  put(`mipmap-${k}`, 'ic_maskable.png', full(0.88), 82 * m);
  put(`drawable-${k}`, 'splash.png', any, 300 * m);
  for (const i of [0, 1, 2]) put(`drawable-${k}`, `shortcut_${i}.png`, full(0.88), 48 * m);
}
