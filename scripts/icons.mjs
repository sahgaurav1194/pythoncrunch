// Draws the app icons (PWA manifest, iOS home screen, Play Store) from the >_ logo.
// Run once after changing the logo: node scripts/icons.mjs  (writes public/icons/*.png)
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync, mkdirSync } from 'node:fs';

const BLUE = '#2f5f8f', YELLOW = '#ffd43b', INK = '#1d1a16';
// The prompt glyph on a 32-unit grid, same strokes as the header logo.
const glyph = `<path d="M7 10l5 4.5-5 4.5" fill="none" stroke="${YELLOW}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 20h7" stroke="${YELLOW}" stroke-width="3" stroke-linecap="round"/>`;

// "any" icon: the header logo (blue tile with a dark offset shadow) on transparency.
const any = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="3" y="3" width="27.5" height="27.5" rx="6" fill="${INK}"/><rect x="1" y="1" width="27.5" height="27.5" rx="6" fill="${BLUE}" stroke="${INK}" stroke-width="1.2"/><g transform="translate(0.25 -0.25)">${glyph}</g></svg>`;
// Full-bleed icon for maskable, Play Store and iOS: blue square, glyph inside the 80% safe circle.
const full = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${BLUE}"/><g transform="translate(16 16) scale(${scale}) translate(-14.5 -15)">${glyph}</g></svg>`;

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
const png = (svg, size, name) => {
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
  writeFileSync(new URL(name, out), img);
};
png(any, 192, 'icon-192.png');
png(any, 512, 'icon-512.png');
png(full(1.05), 512, 'maskable-512.png');
png(full(1.05), 192, 'maskable-192.png');
png(full(1.25), 180, 'apple-touch-icon.png');
png(full(1.25), 512, 'play-512.png');
