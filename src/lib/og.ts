// Build-time social share images (1200x630 PNG) drawn with satori + resvg.
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import logoSvg from '../assets/logo.svg?raw';

const require = createRequire(import.meta.url);
const font = (w: number) =>
  readFileSync(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff`));
const fonts = [
  { name: 'JBM', data: font(400), weight: 400 as const, style: 'normal' as const },
  { name: 'JBM', data: font(700), weight: 700 as const, style: 'normal' as const },
];

const INK = '#1d1a16', CREAM = '#f6f1e7', BLUE = '#2f5f8f', YELLOW = '#ffd43b';
type El = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (El | string)[]): El => ({
  type, props: { style: { display: 'flex', boxSizing: 'border-box', ...style }, children },
});

// JetBrains Mono turns == -> != into ligatures; a hair space between the characters keeps them literal.
const noLig = (t: string) => t.replace(/([=!<>\-:*/])(?=[=<>\-:*/])/g, '$1\u200a');
const clip = (t: string, n: number) => (t.length > n ? t.slice(0, n - 3).replace(/\s+\S*$/, '') + '…' : t);

export async function ogPng(opts: { kicker: string; title: string; summary: string; subject?: string; foot?: string }): Promise<Buffer> {
  const title = noLig(opts.title), summary = noLig(clip(opts.summary, 140));
  const logo = h('div', { alignItems: 'center', gap: 18 },
    { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`, width: 76, height: 76 } } as El,
    h('div', { fontSize: 36, fontWeight: 700, color: INK }, 'PapaCode', ...(opts.subject ? [h('span', { color: BLUE, marginLeft: 18 }, opts.subject)] : [])),
  );
  const card = h('div', { flexDirection: 'column', width: 1088, height: 400, marginTop: 30, overflow: 'hidden', padding: '40px 48px', background: '#fffdf8',
    border: `4px solid ${INK}`, borderRadius: 20, boxShadow: `10px 10px 0 ${INK}` },
    h('div', { fontSize: 24, color: BLUE, fontWeight: 700, letterSpacing: 1 }, opts.kicker.toUpperCase()),
    h('div', { width: '100%', fontSize: opts.title.length > 30 ? 48 : 60, fontWeight: 700, color: INK, marginTop: 14, lineHeight: 1.15 }, title),
    h('div', { width: '100%', fontSize: 24, color: '#4a443b', marginTop: 20, lineHeight: 1.45 }, summary),
  );
  const foot = h('div', { width: 1088, marginTop: 30, alignItems: 'center', fontSize: 22, color: INK, justifyContent: 'space-between' },
    h('span', {}, opts.foot ?? 'Free animated coding chapters'),
    h('span', { background: YELLOW, border: `3px solid ${INK}`, borderRadius: 999, padding: '4px 18px' }, 'Beginner + Interview'));
  const root = h('div', { width: 1200, height: 630, padding: '40px 56px',  background: CREAM, flexDirection: 'column', fontFamily: 'JBM' },
    logo, card, foot);
  const svg = await satori(root as never, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

/** Portrait 1080x1350 cheat-sheet card for Instagram and LinkedIn: up to 5 takeaways and a link back to the site. */
export async function cardPng(opts: { subject: string; kicker: string; title: string; points: string[]; link: string; foot: string }, width = 1080): Promise<Buffer> {
  const pts = opts.points.slice(0, 5).map((p) => noLig(clip(p.replace(/`/g, ''), 120)));
  const logo = h('div', { alignItems: 'center', gap: 16 },
    { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`, width: 64, height: 64 } } as El,
    h('div', { fontSize: 34, fontWeight: 700, color: INK }, 'PapaCode', h('span', { color: BLUE, marginLeft: 14 }, opts.subject)));
  const big = pts.length <= 3;
  const item = (t: string, i: number) => h('div', { alignItems: 'flex-start', gap: 20, marginTop: big ? 40 : 30 },
    h('div', { width: 52, height: 52, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: YELLOW, border: `3px solid ${INK}`, fontSize: 26, fontWeight: 700, color: INK }, String(i + 1)),
    h('div', { flex: 1, fontSize: big ? 36 : 31, lineHeight: 1.4, color: INK }, t));
  const card = h('div', { flexDirection: 'column', width: 968, height: 1000, marginTop: 34, padding: '40px 44px', overflow: 'hidden', background: '#fffdf8',
    border: `4px solid ${INK}`, borderRadius: 22, boxShadow: `10px 10px 0 ${INK}` },
    h('div', { fontSize: 24, color: BLUE, fontWeight: 700, letterSpacing: 1 }, opts.kicker.toUpperCase()),
    h('div', { width: '100%', fontSize: opts.title.length > 28 ? 48 : 58, fontWeight: 700, color: INK, marginTop: 10, lineHeight: 1.15 }, noLig(opts.title)),
    h('div', { flexDirection: 'column', marginTop: 10, flex: 1 }, ...pts.map(item)),
    h('div', { fontSize: 24, color: '#4a443b', borderTop: `3px dashed ${INK}`, paddingTop: 18 }, opts.foot));
  const foot = h('div', { width: 968, marginTop: 36, alignItems: 'center', justifyContent: 'space-between', fontSize: 24, color: INK },
    h('span', {}, 'Free animated chapters at'),
    h('span', { background: YELLOW, border: `3px solid ${INK}`, borderRadius: 999, padding: '6px 20px', fontWeight: 700 }, opts.link));
  const root = h('div', { width: 1080, height: 1350, padding: '50px 56px', background: CREAM, flexDirection: 'column', fontFamily: 'JBM' }, logo, card, foot);
  const svg = await satori(root as never, { width: 1080, height: 1350, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}
