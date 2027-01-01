// Diagram parts that show things changing: windows (terminal, file, web page), zones and free arrows.
import type { CSSProperties } from 'react';
import type { El } from './course-types';

/** Something that appears can travel in from another place (a file moving to the staging area, a commit to GitHub). */
export const flyIn = (e: El, measure?: boolean) => !e.fly || measure ? {} : {
  className: 'd-fly', style: { '--fx': `${e.fly[0] - (e.x ?? 0)}px`, '--fy': `${e.fly[1] - (e.y ?? 0)}px` } as CSSProperties,
};

const LINE_H = 18;
const lineCls = (t: string, kind?: string) => {
  const s = t.trimStart();
  if (kind === 'diff' && /^[+-]/.test(t)) return t[0] === '+' ? ' ok' : ' bad';
  if (s[0] === '✓') return ' ok';
  if (s[0] === '✗') return ' bad';
  if (s[0] === '●') return ' run';
  if (kind === 'term') return s.startsWith('$ ') ? ' cmd' : ' mute';
  return s[0] === '#' && kind !== 'page' ? ' mute' : '';
};

/** A small window with lines of text. `on` marks lines, `n` shows only the first n. x/y = top left. */
export function Doc({ e, hot, place, measure }: { e: El; hot: boolean; place: object; measure?: boolean }) {
  const lines = (e.lines ?? []) as string[], w = e.w ?? 200, top = e.label ? 24 : 4;
  const h = e.h ?? top + lines.length * LINE_H + 8, n = measure ? lines.length : e.n ?? lines.length;
  return (
    <g className={`d-doc k-${e.kind ?? 'file'} tone-${e.tone ?? 'plain'}${hot ? ' hot' : ''}${e.dim ? ' dim' : ''}${e.down ? ' down' : ''}`} {...place}>
      <g {...flyIn(e, measure)}>
        <rect className="d-shape" width={w} height={h} rx={7} />
        {e.label && <>
          <text className="d-doc-t" x={10} y={17}>{e.label}</text>
          {e.state && <text className="d-doc-s" x={w - 10} y={17} textAnchor="end">{e.state}</text>}
          <line className="d-doc-l" x1={0} x2={w} y1={24} y2={24} />
        </>}
        {lines.slice(0, n).map((t, i) => (
          <g key={i} transform={`translate(0,${top + 4 + i * LINE_H})`}>
            {!measure && e.on?.includes(i + 1) && <rect className="d-doc-on" x={4} y={0} width={w - 8} height={LINE_H} rx={4} />}
            <text className={`d-doc-c${lineCls(t, e.kind)}`} x={10} y={13} style={{ fontSize: e.size ?? 12 }}>{t}</text>
          </g>
        ))}
      </g>
    </g>
  );
}

export function Arrow({ e, hot }: { e: El; hot: boolean }) {
  const { x = 0, y = 0, x2 = 0, y2 = 0, label } = e, mx = (x + x2) / 2, my = (y + y2) / 2, w = (label?.length ?? 0) * 7.2 + 14;
  return (
    <g className={`d-edge${hot ? ' hot' : ''}${e.down ? ' down' : ''}`}>
      <line x1={x} y1={y} x2={x2} y2={y2} markerEnd="url(#d-arrow)" />
      {label && <>
        <rect className="d-edge-bg" x={mx - w / 2} y={my - 10} width={w} height={20} rx={5} />
        <text className="d-edge-label" x={mx} y={my + 4} textAnchor="middle">{label}</text>
      </>}
    </g>
  );
}

export const Zone = ({ e, hot }: { e: El; hot: boolean }) => (
  <g className={`d-zone${hot ? ' hot' : ''}`} transform={`translate(${e.x},${e.y})`}>
    <rect width={e.w} height={e.h} rx={12} />
    <text className="d-zone-t" x={12} y={20}>{e.label}</text>
    {e.sub && <text className="d-sub" x={12} y={35}>{e.sub}</text>}
  </g>
);
