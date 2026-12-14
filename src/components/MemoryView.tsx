import { useEffect, useRef, useState } from 'react';
import type { Frame, HeapObj, Ref, Step } from './types';

const ROW = 34, NAME_X = 8, NAME_W = 92, OBJ_X = 170, PAD = 10;
const SCALARS = new Set(['int', 'float', 'str', 'bool', 'NoneType', 'complex']);

// Objects shown as boxes: anything a variable points at, plus nested containers.
function shownRefs(f: Frame): Set<Ref> {
  const s = new Set<Ref>();
  f.stack.forEach((fr) => fr.vars.forEach((v) => s.add(v.ref)));
  for (const o of Object.values(f.heap)) {
    const kids = o.items ?? o.entries?.flat() ?? [];
    kids.forEach((r) => { if (f.heap[r] && !SCALARS.has(f.heap[r].type)) s.add(r); });
  }
  return s;
}

// Stable slot for each object across the whole step, by first appearance.
export function objectSlots(step: Step): Ref[] {
  const order: Ref[] = [];
  step.frames.forEach((f) => shownRefs(f).forEach((r) => { if (!order.includes(r)) order.push(r); }));
  return order;
}

function label(ref: Ref, heap: Record<Ref, HeapObj>, shown: Set<Ref>): string {
  const o = heap[ref];
  if (!o) return '?';
  if (o.value !== undefined && SCALARS.has(o.type)) return o.value;
  if (shown.has(ref) && !SCALARS.has(o.type)) return '•';
  return o.value ?? '…';
}

function body(o: HeapObj, heap: Record<Ref, HeapObj>, shown: Set<Ref>): string {
  const more = o.more ? `, …+${o.more}` : '';
  if (o.items) {
    const inner = o.items.map((r) => label(r, heap, shown)).join(', ') + more;
    return o.type === 'tuple' ? `(${inner})` : o.type === 'list' ? `[${inner}]` : `{${inner}}`;
  }
  if (o.entries) return `{${o.entries.map(([k, v]) => `${label(k, heap, shown)}: ${label(v, heap, shown)}`).join(', ')}${more}}`;
  return o.value ?? '';
}

// Tween arrow end points so rebinding visibly swings the arrow.
function useTween(target: Record<string, number>, ms = 350) {
  const [cur, setCur] = useState(target);
  const from = useRef(target);
  const key = JSON.stringify(target);
  useEffect(() => {
    const start = performance.now(), src = { ...from.current };
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - (1 - k) ** 3;
      const next: Record<string, number> = {};
      for (const id in target) next[id] = id in src ? src[id] + (target[id] - src[id]) * e : target[id];
      from.current = next;
      setCur(next);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key]);
  return cur;
}

export default function MemoryView({ frame, slots }: { frame: Frame; slots: Ref[] }) {
  const shown = shownRefs(frame);
  const rows: { kind: 'frame' | 'var'; text: string; ref?: Ref; id: string }[] = [];
  frame.stack.forEach((fr, i) => {
    rows.push({ kind: 'frame', text: fr.name === 'global' ? 'globals' : `${fr.name}()`, id: `f${i}` });
    fr.vars.forEach((v) => rows.push({ kind: 'var', text: v.name, ref: v.ref, id: `f${i}.${v.name}` }));
  });
  const objY = (r: Ref) => PAD + slots.indexOf(r) * ROW + ROW / 2;
  const targets: Record<string, number> = {};
  rows.forEach((row) => { if (row.ref) targets[row.id] = objY(row.ref); });
  const tween = useTween(targets);
  const ys = (id: string) => tween[id] ?? targets[id];
  const height = PAD * 2 + Math.max(rows.length, slots.length) * ROW;

  return (
    <svg className="memory" viewBox={`0 0 440 ${height}`} style={{ height }} role="img" aria-label="Names and the objects they point to">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="arrow-head" />
        </marker>
      </defs>
      {slots.map((r) => {
        const o = frame.heap[r];
        const on = !!o && shown.has(r);
        return (
          <g key={r} className={`obj ${on ? 'on' : 'off'}`} transform={`translate(${OBJ_X},${objY(r) - ROW / 2 + 3})`}>
            <rect width="260" height={ROW - 6} rx="6" />
            {o && <text x="8" y={ROW / 2 + 1} className="obj-type">{o.type === 'function' ? 'fn' : o.type}</text>}
            {o && <text x="52" y={ROW / 2 + 1} className="obj-val">{body(o, frame.heap, shown)}</text>}
            <text x="252" y={ROW / 2 + 1} className="obj-id" textAnchor="end">{r}</text>
          </g>
        );
      })}
      {rows.map((row, i) => {
        const y = PAD + i * ROW + ROW / 2;
        if (row.kind === 'frame') return <text key={row.id} x={NAME_X} y={y + 4} className="frame-name">{row.text}</text>;
        return (
          <g key={row.id}>
            <rect x={NAME_X + 8} y={y - ROW / 2 + 3} width={NAME_W - 8} height={ROW - 6} rx="6" className="name-box" />
            <text x={NAME_X + 16} y={y + 4} className="name-text">{row.text}</text>
            <path d={`M${NAME_X + NAME_W},${y} C${OBJ_X - 30},${y} ${NAME_X + NAME_W + 30},${ys(row.id)} ${OBJ_X - 2},${ys(row.id)}`}
              className="arrow" markerEnd="url(#arrow)" />
          </g>
        );
      })}
    </svg>
  );
}
