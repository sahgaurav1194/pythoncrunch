// Player for the diagram courses (System Design, Machine Learning, Generative AI).
// A step is a scene of elements; each frame patches it, says one line and highlights ("hot") a few ids.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import PlayerShell from './PlayerShell';
import Inline from './Inline';
import { Arrow, Doc, Zone, flyIn } from './DiagramParts';
import type { CourseLesson, DiagramStep, El } from './course-types';

const W = 720, H = 400;
const BOX_W = 124, BOX_H = 54;
const CLS = ['var(--blue)', 'var(--terra)', 'var(--green)', 'var(--purple)'];

function sceneAt(step: Pick<DiagramStep, 'scene' | 'frames'>, f: number): Map<string, El> {
  const m = new Map<string, El>(step.scene.els.map((e) => [e.id, { ...e }]));
  for (let i = 0; i <= f; i++) {
    for (const [id, patch] of Object.entries(step.frames[i].set ?? {})) m.set(id, { ...m.get(id)!, ...patch } as El);
  }
  return m;
}

const fmtNum = (v: number, fmt?: string) =>
  fmt === 'pct' ? `${Math.round(v * 100)}%` : fmt === 'int' ? String(Math.round(v)) : String(Math.round(v * 100) / 100);

// Where the segment from a box centre towards (tx, ty) leaves the box.
function exitPoint(b: El, tx: number, ty: number): [number, number] {
  const cx = b.x ?? 0, cy = b.y ?? 0;
  const hw = (b.type === 'box' ? b.w ?? BOX_W : b.w ?? 90) / 2 + 4, hh = (b.type === 'box' ? b.h ?? BOX_H : b.h ?? 30) / 2 + 4;
  const dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return [cx, cy];
  if (b.shape === 'circle') { const r = Math.max(hw, hh), d = Math.hypot(dx, dy); return [cx + (dx / d) * r, cy + (dy / d) * r]; }
  const s = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return [cx + dx * s, cy + dy * s];
}

function Box({ e, hot, measure }: { e: El; hot: boolean; measure?: boolean }) {
  const w = e.w ?? BOX_W, h = e.h ?? BOX_H;
  const cls = `d-box tone-${e.tone ?? 'plain'}${hot ? ' hot' : ''}${e.down ? ' down' : ''}${e.dim ? ' dim' : ''}`;
  let shape;
  if (e.shape === 'db') {
    const ry = 9;
    shape = <>
      <path className="d-shape" d={`M${-w / 2},${-h / 2 + ry} v${h - 2 * ry} a${w / 2},${ry} 0 0 0 ${w},0 v${-(h - 2 * ry)} a${w / 2},${ry} 0 0 0 ${-w},0 z`} />
      <path className="d-line" d={`M${-w / 2},${-h / 2 + ry} a${w / 2},${ry} 0 0 0 ${w},0`} />
    </>;
  } else if (e.shape === 'circle') {
    shape = <circle className="d-shape" r={Math.max(w, h) / 2} />;
  } else {
    const rx = e.shape === 'pill' || e.shape === 'user' ? h / 2 : 8;
    shape = <>
      <rect className="d-shape" x={-w / 2} y={-h / 2} width={w} height={h} rx={rx} />
      {e.shape === 'queue' && [1, 2, 3].map((k) => <line key={k} className="d-line" x1={w / 2 - k * 14} x2={w / 2 - k * 14} y1={-h / 2} y2={h / 2} />)}
    </>;
  }
  return (
    <g className={cls} {...at(e, measure)}>
     <g {...flyIn(e, measure)}>
      {shape}
      <text className="d-label" y={(e.sub ? -4 : 5) + (e.shape === 'db' ? 5 : 0)} textAnchor="middle" style={e.size ? { fontSize: e.size } : undefined}>{e.label}</text>
      {e.sub && <text className="d-sub" y={e.shape === 'db' ? 18 : 13} textAnchor="middle">{e.sub}</text>}
      {e.down && <text className="d-x" x={w / 2 - 4} y={-h / 2 + 4} textAnchor="middle">✕</text>}
     </g>
    </g>
  );
}

function Edge({ e, m, hot }: { e: El; m: Map<string, El>; hot: boolean }) {
  const a = m.get(e.from!), b = m.get(e.to!);
  if (!a || !b || a.hidden || b.hidden) return null;
  const [x1, y1] = exitPoint(a, b.x ?? 0, b.y ?? 0);
  const [x2, y2] = exitPoint(b, a.x ?? 0, a.y ?? 0);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return (
    <g className={`d-edge${hot ? ' hot' : ''}${e.dash ? ' dash' : ''}${e.dim ? ' dim' : ''}${e.down ? ' down' : ''}`}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd="url(#d-arrow)" markerStart={e.both ? 'url(#d-arrow)' : undefined} />
      {e.label && <>
        <rect className="d-edge-bg" x={mx - e.label.length * 3.9 - 5} y={my - 10} width={e.label.length * 7.8 + 10} height={18} rx={5} />
        <text className="d-edge-label" x={mx} y={my + 3} textAnchor="middle">{e.label}</text>
      </>}
    </g>
  );
}

function Bars({ e, hot }: { e: El; hot: boolean }) {
  const items = e.items ?? [], w = e.w ?? 260, rowH = Math.min(40, Math.max(26, (e.h ?? items.length * 34) / Math.max(1, items.length)));
  const max = e.max ?? Math.max(1e-9, ...items.map(([, v]) => Math.abs(v)));
  const lw = 104, bw = w - lw - 60;
  return (
    <g className={`d-bars${hot ? ' hot' : ''}`} transform={`translate(${e.x},${e.y})`}>
      {e.label && <text className="d-cap" y={-8}>{e.label}</text>}
      {items.map(([l, v], i) => (
        <g key={i} transform={`translate(0,${i * rowH})`}>
          <text className="d-sub" x={lw - 8} y={rowH / 2 + 4} textAnchor="end">{l}</text>
          <rect className="d-track" x={lw} y={4} width={bw} height={rowH - 8} rx={4} />
          <rect className="d-bar" x={lw} y={4} width={bw} height={rowH - 8} rx={4}
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, Math.abs(v) / max))})`, transformOrigin: `${lw}px 0`, transformBox: 'view-box' }} />
          <text className="d-num" x={lw + bw + 6} y={rowH / 2 + 4}>{fmtNum(v, e.fmt)}</text>
        </g>
      ))}
    </g>
  );
}

function Plot({ e, hot }: { e: El; hot: boolean }) {
  const w = e.w ?? 300, h = e.h ?? 200, [x0, x1] = e.xr ?? [0, 10], [y0, y1] = e.yr ?? [0, 10];
  const px = (x: number) => ((x - x0) / (x1 - x0)) * w, py = (y: number) => h - ((y - y0) / (y1 - y0)) * h;
  return (
    <g className={`d-plot${hot ? ' hot' : ''}`} transform={`translate(${e.x},${e.y})`}>
      {e.label && <text className="d-cap" y={-8}>{e.label}</text>}
      <rect className="d-plot-bg" width={w} height={h} />
      <line className="d-axis" x1={0} y1={h} x2={w} y2={h} /><line className="d-axis" x1={0} y1={0} x2={0} y2={h} />
      {e.xlabel && <text className="d-sub" x={w / 2} y={h + 16} textAnchor="middle">{e.xlabel}</text>}
      {e.ylabel && <text className="d-sub" transform={`translate(-8,${h / 2}) rotate(-90)`} textAnchor="middle">{e.ylabel}</text>}
      {e.curve && <polyline className="d-curve" points={e.curve.map(([x, y]) => `${px(x)},${py(y)}`).join(' ')} />}
      {((e.lines ?? []) as [number, number, number, number, number?][]).map(([a, b, c, d, k], i) => (
        <line key={i} className="d-pline" x1={px(a)} y1={py(b)} x2={px(c)} y2={py(d)} style={{ stroke: CLS[k ?? 0] }} />
      ))}
      {(e.points ?? []).map(([x, y, k], i) => (
        <circle key={i} className={`d-pt k${k ?? 0}`} r={5} style={{ transform: `translate(${px(x)}px, ${py(y)}px)`, fill: CLS[k ?? 0] }} />
      ))}
      {(e.marks ?? []).map(([x, y, l], i) => (
        <g key={`m${i}`} className="d-mark" style={{ transform: `translate(${px(x)}px, ${py(y)}px)` }}>
          <circle r={7} /><text x={10} y={-8}>{l}</text>
        </g>
      ))}
    </g>
  );
}

function Grid({ e, hot }: { e: El; hot: boolean }) {
  const c = e.cell ?? 40, vals = e.values ?? [], lw = e.rows?.some(Boolean) ? 70 : 0;
  const max = e.max ?? Math.max(1e-9, ...vals.flat().map(Math.abs));
  return (
    <g className={`d-grid${hot ? ' hot' : ''}`} transform={`translate(${e.x},${e.y})`}>
      {e.label && <text className="d-cap" y={(e.cols ? -22 : -8)}>{e.label}</text>}
      {(e.cols ?? []).map((l, j) => <text key={j} className="d-sub" x={lw + j * c + c / 2} y={-6} textAnchor="middle">{l}</text>)}
      {vals.map((row, i) => (
        <g key={i}>
          {e.rows?.[i] && <text className="d-sub" x={lw - 6} y={i * c + c / 2 + 4} textAnchor="end">{e.rows[i]}</text>}
          {row.map((v, j) => (
            <g key={j} transform={`translate(${lw + j * c},${i * c})`}>
              <rect className={`d-cell${e.lit?.some(([r, k]) => r === i && k === j) ? ' lit' : ''}`} width={c - 2} height={c - 2} rx={4} style={{ fillOpacity: 0.12 + 0.88 * Math.min(1, Math.abs(v) / max) }} />
              <text className={`d-cell-num${Math.abs(v) / max > 0.45 ? ' on' : ''}`} x={(c - 2) / 2} y={(c - 2) / 2 + 4} textAnchor="middle">{fmtNum(v, e.fmt)}</text>
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

// The hidden measuring copy places boxes without animation (.d-measure turns transitions off) so getBBox sees final positions.
const at = (e: El, measure?: boolean) =>
  measure ? { transform: `translate(${e.x},${e.y})` } : { style: { transform: `translate(${e.x}px, ${e.y}px)` } };

function Body({ m, hot, measure }: { m: Map<string, El>; hot: Set<string>; measure?: boolean }) {
  const els = [...m.values()].filter((e) => !e.hidden);
  return (
    <g>
      {els.filter((e) => e.type === 'zone').map((e) => <Zone key={e.id} e={e} hot={hot.has(e.id)} />)}
      {els.filter((e) => e.bg).map((e) => <Box key={e.id} e={e} hot={hot.has(e.id)} measure={measure} />)}
      {els.filter((e) => e.type === 'edge').map((e) => <Edge key={e.id} e={e} m={m} hot={hot.has(e.id)} />)}
      {els.filter((e) => !e.bg).map((e) => {
        const on = hot.has(e.id);
        switch (e.type) {
          case 'box': return <Box key={`${e.id}:${e.v ?? ''}`} e={e} hot={on} measure={measure} />;
          case 'doc': return <Doc key={`${e.id}:${e.v ?? ''}`} e={e} hot={on} place={at(e, measure)} measure={measure} />;
          case 'arrow': return <Arrow key={e.id} e={e} hot={on} />;
          case 'chip': return (
            <g key={e.id} className={`d-chip${on ? ' hot' : ''}`} {...at(e, measure)}>
              <rect x={-(e.w ?? 150) / 2} y={-15} width={e.w ?? 150} height={30} rx={15} />
              <text textAnchor="middle" y={5}><tspan className="d-chip-l">{e.label} </tspan><tspan className="d-chip-v">{e.value}</tspan></text>
            </g>
          );
          case 'text': return <text key={e.id} className={`d-text${on ? ' hot' : ''}${e.dim ? ' dim' : ''}${e.anchor === 'start' ? ' d-code' : ''}`} x={e.x} y={e.y} textAnchor={e.anchor ?? 'middle'} style={e.size ? { fontSize: e.size } : undefined}>{e.text || (measure ? 'x' : '')}</text>;
          case 'bars': return <Bars key={e.id} e={e} hot={on} />;
          case 'plot': return <Plot key={e.id} e={e} hot={on} />;
          case 'grid': return <Grid key={e.id} e={e} hot={on} />;
          default: return null;
        }
      })}
    </g>
  );
}

const windows = (step: Pick<DiagramStep, 'scene'>) => step.scene.els.some((e) => e.type === 'zone' || e.type === 'doc');

// Fit the view to what the step ever shows (last frame with everything unhidden), so sparse scenes are not tiny.
function useFit(step: Pick<DiagramStep, 'scene' | 'frames'>): [React.RefObject<SVGGElement | null>, string] {
  const ref = useRef<SVGGElement>(null);
  const [vb, setVb] = useState(`0 0 ${step.scene.w ?? W} ${step.scene.h ?? H}`);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g) return;
    const b = g.getBBox(), pad = 24;
    let w = b.width + pad * 2, h = b.height + pad * 2, x = b.x - pad, y = b.y - pad;
    if (w < 520) { x -= (520 - w) / 2; w = 520; }
    if (h < 260) { y -= (260 - h) / 2; h = 260; }
    const wide = windows(step) ? 1.5 : 1.8; // windows hold small text: let them be taller
    if (w < h * wide) { x -= (h * wide - w) / 2; w = h * wide; }
    setVb(`${Math.round(x)} ${Math.round(y)} ${Math.round(w)} ${Math.round(h)}`);
  }, [step]);
  return [ref, vb];
}

/** Also draws the hand-made pictures of code steps (CodePlayer). */
export function Scene({ step, f }: { step: Pick<DiagramStep, 'scene' | 'frames'>; f: number }) {
  const m = sceneAt(step, f);
  const hot = new Set(step.frames[f].hot ?? []);
  const all = new Map([...sceneAt(step, step.frames.length - 1)].map(([k, e]) => [k, { ...e, hidden: false }]));
  const [ref, vb] = useFit(step);
  const svg = useRef<SVGSVGElement>(null);
  // On phones the scene is wider than the screen: scroll it so the highlighted part is in view.
  useEffect(() => {
    const el = svg.current, wrap = el?.parentElement;
    if (!el || !wrap || wrap.scrollWidth <= wrap.clientWidth + 4 || (!hot.size && f)) return;
    const [vx, , vw] = vb.split(' ').map(Number);
    const k = el.clientWidth / vw, view = wrap.clientWidth;
    const marked = Object.entries(step.frames[f].set ?? {}).filter(([, d]) => d.on?.length).map(([id]) => id);
    const spans = [...new Set(hot.size ? [...hot, ...marked] : m.keys())].flatMap((id) => {
      const e = m.get(id);
      if (!e || e.hidden) return [];
      const xs = e.type === 'edge' ? [m.get(e.from!)?.x ?? 0, m.get(e.to!)?.x ?? 0] : e.type === 'arrow' ? [e.x!, e.x2!]
        : e.x == null ? [] : ['bars', 'plot', 'grid', 'doc', 'zone'].includes(e.type) ? [e.x, e.x + (e.w ?? 300)] : [e.x - (e.w ?? 124) / 2, e.x + (e.w ?? 124) / 2];
      return xs.length ? [[(Math.min(...xs) - vx) * k, (Math.max(...xs) - vx) * k]] : [];
    }).sort((p, q) => p[0] - q[0]);
    // Parts that do not fit on the screen together are shown one after the other, from left to right.
    const stops: number[][] = [];
    for (const [l, r] of spans) {
      const last = stops.at(-1);
      if (last && Math.max(last[1], r) - last[0] <= view) last[1] = Math.max(last[1], r);
      else stops.push([l, r]);
    }
    if (!hot.size) stops.splice(1); // nothing highlighted at the start: just show where the picture begins
    const max = wrap.scrollWidth - view;
    const lefts = stops.map(([l, r]) => Math.min(max, Math.max(0, r - l > view ? l - 8 : (l + r - view) / 2))).filter((x, i, all) => !i || Math.abs(x - all[i - 1]) > 24);
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' as const : 'smooth' as const;
    const timers = lefts.map((left, i) => setTimeout(() => wrap.scrollTo({ left, behavior }), i * 2200));
    return () => timers.forEach(clearTimeout);
  }, [step, f, vb]);
  return (
    <svg ref={svg} className={`scene${windows(step) ? ' win' : ''}`} viewBox={vb} role="img" aria-label={step.frames[f].say}>
      <defs>
        <marker id="d-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="d-arrow-head" />
        </marker>
      </defs>
      <g ref={ref} className="d-measure" visibility="hidden" aria-hidden="true"><Body m={all} hot={new Set()} measure /></g>
      <Body m={m} hot={hot} />
    </svg>
  );
}

function Stage({ step, f }: { step: DiagramStep; f: number }) {
  return (
    <div className="panes diagram">
      <div className="pane">
        <p className="say" aria-live="polite"><span className="say-n">{f + 1} of {step.frames.length}</span><span><Inline text={step.frames[f].say} /></span></p>
        <div className="scene-wrap"><Scene step={step} f={f} /></div>
      </div>
    </div>
  );
}

// Autoplay leaves each caption on screen long enough to read it and look at the picture.
const readTime = (s: DiagramStep, f: number) => Math.max(1800, 1200 + s.frames[f].say.split(' ').length * 260);

export default function DiagramPlayer({ lesson }: { lesson: CourseLesson<DiagramStep> }) {
  return <PlayerShell steps={lesson.steps} frames={(s) => s.frames.length} render={(s, f) => <Stage step={s} f={f} />} delay={readTime} part={lesson.part} />;
}
