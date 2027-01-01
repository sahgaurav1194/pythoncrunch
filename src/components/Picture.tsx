// The moving picture above the code: arrays with pointers, linked lists, trees, graphs, recursion, grids,
// tables, tensors, models. Views are recorded from real runs (public/visualize/pics.py, scripts/pics.py);
// this file only draws them. Things keep their keys between ticks, so CSS transitions make them move.
import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import '../styles/picture.css';

type Cell = string;
export interface View {
  k: string; n?: string; c?: any; p?: Record<string, number>; r?: any[]; w?: any[]; win?: [number, number] | [string, string];
  role?: string; more?: number; nodes?: any[]; e?: any[]; at?: number | null; s?: (number | string)[]; t?: string; [x: string]: any;
}
export interface Tick { l: number[]; s: string; v: number[]; fr?: number; o?: string; set?: Record<string, any>; hot?: string[]; f?: [number, string, number] }
export interface Pic { views: View[]; ticks: Tick[]; scene?: { els: any[] } }

const px = (n: number) => `${Math.round(n * 10) / 10}px`;
const pct = (n: number) => `calc(var(--cw) * ${n})`;
const has = (a: any[] | undefined, x: any) => !!a && a.includes(x);
const has2 = (a: any[] | undefined, i: number, j: number) => !!a && a.some((q) => q[0] === i && q[1] === j);
const ROLE: Record<string, string> = { stack: 'stack, last in first out', queue: 'queue, first in first out', heap: 'heap, smallest on top', str: 'text' };

// Pointer names keep one colour for the whole step.
const TONES = ['a', 'b', 'c', 'd'];
const FIXED: Record<string, string> = { lo: 'a', left: 'a', l: 'a', start: 'a', slow: 'a', prev: 'a', hi: 'b', right: 'b', r: 'b', end: 'b', fast: 'b', head: 'b', mid: 'c', i: 'c', j: 'b', cur: 'c', node: 'c', n: 'c', u: 'c', v: 'b' };
const tone = (name: string) => FIXED[name] ?? TONES[[...name].reduce((h, c) => h * 7 + c.charCodeAt(0), 1) % 4];

function Box({ v, children, wide }: { v: View; children: ReactNode; wide?: boolean }) {
  const shape = v.s && v.k !== 'table' ? v.s.join(' × ') : v.s ? `${v.s[0]} row${v.s[0] === 1 ? '' : 's'} × ${v.s[1]} column${v.s[1] === 1 ? '' : 's'}` : '';
  const name = v.n === 'result' ? 'printed' : v.n === 'app graph' ? 'the graph' : v.n;
  return (
    <div className={`pv pv-${v.k}${wide ? ' wide' : ''}`}>
      {(name || shape) && <div className="pv-name">{name && <b>{name}</b>}{v.role && ROLE[v.role] && <i>{ROLE[v.role]}</i>}{shape && <i>{shape}{v.t ? ` ${v.t}` : ''}</i>}{!shape && v.t && <i>{v.t}</i>}</div>}
      {children}
    </div>
  );
}

// words need room: long labels get a smaller font and a minimum width, and the row scrolls inside its box
const longest = (c: Cell[]) => Math.max(0, ...c.map((x) => String(x).length));
const cellW = (c: Cell[]) => Math.max(46, Math.min(112, Math.max(0, ...c.map((x) => String(x).length)) * 8.4 + 16));

function Arr({ v, keys }: { v: View; keys?: string[] }) {
  const c: Cell[] = v.c, n = Math.max(1, c.length + (v.more ? 1 : 0));
  const ptr = Object.entries(v.p ?? {});
  // names that would touch go on the next line down
  const cw = cellW(c), level: number[] = [];
  ptr.forEach(([name, i], k) => {
    let l = 0;
    while (ptr.slice(0, k).some(([m, j], q) => level[q] === l && Math.abs(i - j) * cw < (name.length + m.length) * 4.2 + 22)) l++;
    level.push(l);
  });
  const deep = Math.max(0, ...level.map((l) => l + 1));
  const out = ptr.some(([, i]) => i < 0 || i >= c.length);
  const win = v.win as [number, number] | undefined;
  const long = longest(c), min = long > 3 ? Math.min(104, long * 7 + 12) : 25, box = useRef<HTMLDivElement>(null);
  const eye = ptr.length ? Math.max(...ptr.map(([, i]) => i)) : Array.isArray(v.w) && v.w.length ? Number(v.w[v.w.length - 1]) : -1;
  useEffect(() => { // keep the cell being talked about in view
    const b = box.current;
    if (b && eye >= 0 && b.scrollWidth > b.clientWidth + 2) b.scrollTo({ left: ((eye + 0.5) / n) * b.scrollWidth - b.clientWidth / 2, behavior: 'smooth' });
  }, [eye, n]);
  const top = v.bars ? 74 : 0, hi = Math.max(1, ...c.map(Number).filter(Number.isFinite));
  return (
    <Box v={v} wide>
      <div className="pv-scroll" ref={box}>
        <div className={`pv-track${long > 5 ? ' long' : ''}`} style={{ '--min': px(min), '--n': n + (out ? 1 : 0), '--max': px(cellW(c)), height: px(64 + top + deep * 20), '--top': px(top), marginLeft: ptr.some(([, i]) => i < 0) ? 'var(--cw)' : undefined } as CSSProperties}>
          {win && win[1] >= win[0] && <div className="pv-win" style={{ transform: `translateX(${pct(win[0])})`, width: pct(win[1] - win[0] + 1) }} />}
          {top > 0 && c.map((x, i) => <div key={`b${i}`} className="pv-col" style={{ transform: `translateX(${pct(i)})`, height: px(Math.max(2, (Number(x) / hi) * (top - 6))) }} />)}
          {c.map((x, i) => (
            <div key={keys?.[i] ?? i} className={`pv-cell${has(v.w, i) ? ' w' : has(v.r, i) ? ' r' : ''}${win && win[1] >= win[0] && (i < win[0] || i > win[1]) ? ' out' : ''}`} style={{ transform: `translateX(${pct(i)})` }}>{x}</div>
          ))}
          {v.more && <div className="pv-cell more" style={{ transform: `translateX(${pct(c.length)})` }}>+{v.more}</div>}
          {c.length === 0 && <span className="pv-empty">empty</span>}
          {c.map((_, i) => <span key={`i${i}`} className="pv-idx" style={{ transform: `translateX(${pct(i)})` }}>{i}</span>)}
          {ptr.map(([name, i], k) => (
            <div key={`p${name}`} className={`pv-ptr t-${tone(name)}`} style={{ transform: `translate(${pct(i)}, ${level[k] * 20}px)` }}><span>{level[k] ? '' : '▲ '}{name}</span></div>
          ))}
        </div>
      </div>
      {v.role === 'heap' && c.length > 1 && <Heap c={c} w={v.w} />}
    </Box>
  );
}

function Mat({ v }: { v: View }) {
  const rows: Cell[][] = v.c, w = Math.max(34, Math.min(64, Math.max(...rows.flat().map((x) => x.length)) * 8.4 + 12));
  return (
    <Box v={v}>
      <div className="pv-scroll"><div className="pv-mat" style={{ gridTemplateColumns: `20px repeat(${rows[0].length}, minmax(22px, ${px(w)}))` }}>
        <span />{rows[0].map((_, j) => <span key={j} className="pv-idx2">{j}</span>)}
        {rows.map((r, i) => [<span key={`r${i}`} className="pv-idx2">{i}</span>, ...r.map((x, j) => {
          const cur = v.cur?.find((q: any) => q[0] === i && q[1] === j);
          return <div key={`${i}-${j}`} title={cur?.[2]} className={`pv-c2${has2(v.w, i, j) ? ' w' : has2(v.r, i, j) ? ' r' : has2(v.seen, i, j) ? ' seen' : ''}${has2(v.q, i, j) ? ' q' : ''}${cur ? ' cur' : ''}`}>{x}</div>;
        })])}
      </div></div>
      {(v.seen || v.q) && <p className="pv-key">{v.seen && <><i className="k-seen" /> seen </>}{v.q && <><i className="k-q" /> waiting</>}</p>}
    </Box>
  );
}

function Heat({ v }: { v: View }) {
  const rows: Cell[][] = v.c, nums = rows.flat().map(Number), max = Math.max(1e-9, ...nums.filter(Number.isFinite).map(Math.abs));
  const w = Math.max(30, Math.min(70, Math.max(0, ...rows.flat().map((x) => x.length)) * 7.6 + 10));
  const s = v.s ?? [], deep = s.length > 2 ? Number(s[0]) : 0;
  return (
    <Box v={v}>
      {rows.length > 0 && <div className="pv-scroll"><div className={`pv-heat${deep > 1 ? ' deep' : ''}`} style={{ gridTemplateColumns: `repeat(${rows[0].length}, ${px(w)})` }}>
        {rows.map((r, i) => r.map((x, j) => {
          const n = Number(x), a = Number.isFinite(n) ? Math.min(1, Math.abs(n) / max) : 0;
          return <div key={`${i}-${j}`} className={`pv-h${has2(v.w, i, j) ? ' w' : ''}`} style={{ '--a': `${Math.round(a * 62)}%`, '--h': n < 0 ? 'var(--terra)' : 'var(--blue)' } as CSSProperties}>{x}</div>;
        }))}
      </div></div>}
      {(v.cut || deep > 1) && <p className="pv-key">{deep > 1 ? `first of ${deep} layers` : ''}{v.cut && deep > 1 ? ', ' : ''}{v.cut ? 'top left corner' : ''}</p>}
    </Box>
  );
}

function TableView({ v }: { v: View }) {
  const rows: (Cell | null)[][] = v.c;
  const more = Number(v.s?.[0]) - rows.length, moreC = Number(v.s?.[1]) - v.h.length;
  return (
    <Box v={v.s?.[0] === '?' ? { ...v, s: undefined } : v}>
      <div className="pv-scroll"><table>
        <thead><tr><th className="ix">{v.in ?? ''}</th>{v.h.map((h: string, j: number) => <th key={j} className={has(v.wc, j) ? 'w' : ''}>{h}</th>)}{moreC > 0 && <th>…</th>}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i} className={`${has(v.gone, i) ? 'gone' : ''}${v.g ? ` g${v.g[i] % 6}` : ''}`}><td className="ix">{v.i[i]}</td>{r.map((x, j) => <td key={j} className={`${x === null ? 'na' : ''}${has(v.wc, j) || has2(v.w, i, j) ? ' w' : ''}`}>{x ?? 'missing'}</td>)}{moreC > 0 && <td>…</td>}</tr>
        ))}</tbody>
      </table></div>
      {more > 0 && <p className="pv-key">and {more} more row{more > 1 ? 's' : ''}</p>}
    </Box>
  );
}

// ---- drawings with nodes and arrows ----
function Svg({ w, h, children, label, min }: { w: number; h: number; children: ReactNode; label: string; min?: number }) {
  return <div className="pv-scroll"><svg className="pv-svg" viewBox={`0 0 ${w} ${h}`} style={{ width: w, minWidth: Math.min(w, min ?? 300) }} role="img" aria-label={label}>
    <defs><marker id="pv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" /></marker></defs>
    {children}
  </svg></div>;
}

function Node({ x, y, w, label, cls, sub, tags, round = true }: { x: number; y: number; w: number; label: string; cls?: string; sub?: string; tags?: string[]; round?: boolean }) {
  return (
    <g className={`pv-node ${cls ?? ''}`} style={{ transform: `translate(${px(x)}, ${px(y)})` }}>
      <rect x={-w / 2} y={-16} width={w} height={32} rx={round ? 16 : 8} />
      <text y={5}>{label}</text>
      {sub !== undefined && <text className="sub" y={31}>{sub}</text>}
      {tags?.map((t, i) => <g key={t} className={`tag t-${tone(t)}`} transform={`translate(0,${-26 - i * 15})`}><text>{t} ▾</text></g>)}
    </g>
  );
}

const tagsAt = (p: Record<string, number> | undefined) => {
  const m: Record<number, string[]> = {};
  for (const [k, i] of Object.entries(p ?? {})) (m[i] ??= []).push(k);
  return m;
};
const nodeW = (labels: string[], least = 34) => Math.max(least, Math.max(0, ...labels.map((l) => l.length)) * 8 + 16);

function Linked({ v, size }: { v: View; size: Size }) {
  const nodes = v.nodes as [number, string, number, number][];
  const w = nodeW(nodes.map((n) => n[1]), 40), dx = w + 34, dy = 84, tags = tagsAt(v.p);
  const at = new Map(nodes.map((n) => [n[0], [20 + w / 2 + n[2] * dx, 66 + n[3] * dy] as const]));
  const W = 40 + (size.x + 1) * dx - 34, H = 66 + size.y * dy + 44;
  const nulls = tags[-1];
  return (
    <Box v={v} wide>
      <Svg w={W} h={H} label="Nodes and the arrows between them">
        {(v.e as [number, number][]).map(([a, b]) => {
          const p = at.get(a)!, q = at.get(b)!, same = p[1] === q[1], near = same && Math.abs(p[0] - q[0]) < dx * 1.2;
          const s = q[0] > p[0] ? 1 : -1;
          const d = a === b ? `M${p[0] - 8},${p[1] + 16} q8,26 16,0`
            : near ? `M${p[0] + s * w / 2},${p[1]} Q${(p[0] + q[0]) / 2},${p[1]} ${q[0] - s * (w / 2 + 2)},${q[1]}`
            : same ? `M${p[0]},${p[1] + 16} Q${(p[0] + q[0]) / 2},${p[1] + 58} ${q[0]},${q[1] + 18}`
            : `M${p[0]},${p[1] + (q[1] > p[1] ? 16 : -16)} Q${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2} ${q[0]},${q[1] + (q[1] > p[1] ? -18 : 18)}`;
          return <path key={a} className="pv-edge" d={d} markerEnd="url(#pv-arrow)" />;
        })}
        {nodes.map(([i, l]) => <Node key={i} x={at.get(i)![0]} y={at.get(i)![1]} w={w} label={l} tags={tags[i]} cls={tags[i] ? 'cur' : ''} round={false} />)}
      </Svg>
      {nulls && <p className="pv-key">{nulls.map((n) => <b key={n}>{n}</b>).reduce<ReactNode[]>((a, x) => a.length ? [...a, ', ', x] : [x], [])} {nulls.length > 1 ? 'point' : 'points'} at nothing</p>}
    </Box>
  );
}

function Tree({ v, size: s }: { v: View; size: Size }) {
  const nodes = v.nodes as [number, string, number, number][];
  const size = { x: Math.max(s.x, ...nodes.map((n) => n[2])), y: Math.max(s.y, ...nodes.map((n) => n[3])) };
  const w = nodeW(nodes.map((n) => n[1])), dx = Math.max(44, w + 8), dy = 62, tags = tagsAt(v.p);
  const at = new Map(nodes.map((n) => [n[0], [14 + w / 2 + n[2] * dx, 46 + n[3] * dy] as const]));
  return (
    <Box v={v}>
      <Svg w={28 + w + size.x * dx} h={46 + size.y * dy + 26} label="A tree of nodes">
        {(v.e as [number, number][]).map(([a, b]) => { const p = at.get(a)!, q = at.get(b)!; return <path key={b} className="pv-edge" d={`M${p[0]},${p[1] + 16} L${q[0]},${q[1] - 16}`} />; })}
        {nodes.map(([i, l]) => <Node key={i} x={at.get(i)![0]} y={at.get(i)![1]} w={w} label={l} tags={tags[i]} cls={tags[i] ? 'cur' : ''} />)}
      </Svg>
    </Box>
  );
}

function Heap({ c, w }: { c: string[]; w?: number[] }) {
  const deep = Math.floor(Math.log2(c.length)), nw = nodeW(c, 30), W = Math.max(2 ** deep * (nw + 8), 120);
  const at = (i: number) => { const d = Math.floor(Math.log2(i + 1)), k = i + 1 - 2 ** d; return [((k + 0.5) / 2 ** d) * W, 20 + d * 50] as const; };
  return <Svg w={W} h={40 + deep * 50} label="The same heap drawn as a tree">
    {c.map((_, i) => { if (!i) return null; const p = at((i - 1) >> 1), q = at(i); return <path key={i} className="pv-edge" d={`M${p[0]},${p[1] + 16} L${q[0]},${q[1] - 16}`} />; })}
    {c.map((l, i) => <Node key={i} x={at(i)[0]} y={at(i)[1]} w={nw} label={l} cls={has(w, i) ? 'new' : i === 0 ? 'cur' : ''} />)}
  </Svg>;
}

function Graph({ v }: { v: View }) {
  const nodes = v.nodes as [string, number, number][], es = v.e as [number, number, string?][];
  const w = nodeW(nodes.map((n) => n[0])), dx = w + (es.some((e) => e[2]) ? 58 : 46), dy = 74, tags = tagsAt(v.p);
  const top = 50, xy = nodes.map(([, x, y]) => [14 + w / 2 + x * dx, top + y * dy] as const);
  const W = Math.max(...xy.map((p) => p[0])) + w / 2 + 14, H = Math.max(...xy.map((p) => p[1])) + 46;
  return (
    <Box v={v}>
      <Svg w={W} h={H} label="A graph: nodes joined by edges" min={Math.min(W, 340)}>
        {es.map(([a, b, l], i) => {
          const p = xy[a], q = xy[b], far = Math.abs(nodes[a][1] - nodes[b][1]) > 1 && Math.abs(p[1] - q[1]) < 20, same = nodes[a][1] === nodes[b][1];
          const mx = (p[0] + q[0]) / 2 + (same ? (Math.abs(nodes[a][2] - nodes[b][2]) > 1 ? w : 0) : 0), my = (p[1] + q[1]) / 2 + (far ? 50 : 0);
          const cut = (a0: readonly [number, number], b0: readonly [number, number]) => { const X = b0[0] - a0[0], Y = b0[1] - a0[1], k = Math.min((w / 2 + 2) / Math.max(1e-6, Math.abs(X)), 18 / Math.max(1e-6, Math.abs(Y))); return [a0[0] + X * k, a0[1] + Y * k] as const; };
          const s = cut(p, [mx, my]), t = cut(q, [mx, my]);
          return <g key={i} className={`pv-ge${has(v.hot, i) ? ' hot' : ''}${has(v.pick, i) ? ' pick' : ''}`}>
            <path className="pv-edge" d={`M${s[0]},${s[1]} Q${mx},${my} ${t[0]},${t[1]}`} markerEnd={v.undirected ? undefined : 'url(#pv-arrow)'} />
            {l && <text x={(s[0] + 2 * mx + t[0]) / 4} y={(s[1] + 2 * my + t[1]) / 4 - 5}>{l}</text>}
          </g>;
        })}
        {nodes.map(([l], i) => <Node key={l + i} x={xy[i][0]} y={xy[i][1]} w={w} label={l} tags={tags[i]} sub={v.b?.[i]}
          cls={`${tags[i] ? 'cur' : ''}${has(v.seen, i) ? ' seen' : ''}${has(v.q, i) ? ' q' : ''}`} round={!v.flow} />)}
      </Svg>
      {(v.seen || v.q || v.bn || v.pick) && <p className="pv-key">{v.seen && <><i className="k-seen" /> done </>}{v.q && <><i className="k-q" /> waiting </>}{v.pick && <><i className="k-pick" /> chosen </>}{v.bn && <>number under a node: <b>{v.bn}</b></>}</p>}
    </Box>
  );
}

function Calls({ v }: { v: View }) {
  const c = v.c as [number, number | null, string, string?][];
  const kids = new Map<number | null, typeof c>();
  c.forEach((q) => kids.set(q[1], [...(kids.get(q[1]) ?? []), q]));
  const w = Math.max(...c.map((q) => q[2].length)) * 7.1 + 16;
  const pos = new Map<number, [number, number]>();
  let leaf = 0, deep = 0;
  const place = (q: (typeof c)[number], d: number): number => {
    deep = Math.max(deep, d);
    const ks = (kids.get(q[0]) ?? []).map((k) => place(k, d + 1));
    const x = ks.length ? (ks[0] + ks[ks.length - 1]) / 2 : leaf++;
    pos.set(q[0], [x, d]);
    return x;
  };
  (kids.get(null) ?? []).forEach((q) => place(q, 0));
  const W = leaf * (w + 10) + 10;
  const live = new Set<number>();
  for (let i: number | null | undefined = v.at; i != null; i = c.find((q) => q[0] === i)?.[1]) live.add(i);
  const cls = (q: (typeof c)[number]) => (q[0] === v.at ? 'cur' : live.has(q[0]) ? 'live' : q[3] !== undefined ? 'seen' : '');
  const title: View = { k: 'calls', n: 'calls', t: 'each call waits for the ones below it' };
  if (W > 860) { // long argument lists: an indented list reads better than a very wide tree
    return <Box v={title} wide><ul className="pv-calls">{c.slice(-14).map((q) => <li key={q[0]} className={cls(q)} style={{ marginLeft: px(pos.get(q[0])![1] * 16) }}>{q[2]}{q[3] !== undefined && <b> → {q[3]}</b>}</li>)}</ul></Box>;
  }
  const at = (i: number) => { const p = pos.get(i)!; return [10 + w / 2 + p[0] * (w + 10), 22 + p[1] * 62] as const; };
  return (
    <Box v={title} wide>
      <Svg w={W} h={56 + deep * 62} label="The calls so far, as a tree" min={Math.min(W, 420)}>
        {c.map((q) => { if (q[1] == null || !pos.has(q[1])) return null; const p = at(q[1]), r = at(q[0]); return <path key={q[0]} className={`pv-edge${live.has(q[0]) ? ' hot' : ''}`} d={`M${p[0]},${p[1] + 16} L${r[0]},${r[1] - 16}`} />; })}
        {c.map((q) => <g key={q[0]} className="pv-pop"><Node x={at(q[0])[0]} y={at(q[0])[1]} w={w} label={q[2]} sub={q[3] !== undefined ? (q[3] === 'done' ? '✓' : `→ ${q[3]}`) : undefined} cls={cls(q)} round={false} /></g>)}
      </Svg>
    </Box>
  );
}

// ---- charts ----
function Hist({ v }: { v: View }) {
  const c: number[] = v.c, max = Math.max(1, ...c), W = 300, H = 120, b = W / c.length;
  return (
    <Box v={{ ...v, s: undefined, t: `${v.s?.[0]} values` }}>
      <Svg w={W} h={H + 20} label={`How the ${v.s?.[0]} values are spread`}>
        {c.map((n, i) => <rect key={i} className="pv-bar" x={i * b + 1} y={H - (n / max) * (H - 16)} width={Math.max(1, b - 2)} height={(n / max) * (H - 16)} rx={2} />)}
        {v.x ? v.x.map((l: string, i: number) => <text key={i} x={(i + 0.5) * b} y={H + 14}>{l}</text>) : <><text x={0} y={H + 14} className="st">{v.lim?.[0]}</text><text x={W} y={H + 14} className="en">{v.lim?.[1]}</text>
          <line className="pv-mean" x1={v.m * W} x2={v.m * W} y1={8} y2={H} /><text x={Math.min(W - 40, Math.max(40, v.m * W))} y={H + 14}>mean {v.mean}</text></>}
        {v.x && c.map((n, i) => <text key={`n${i}`} x={(i + 0.5) * b} y={H - (n / max) * (H - 16) - 4}>{n}</text>)}
      </Svg>
    </Box>
  );
}

const Scatter = ({ v }: { v: View }) => (
  <Box v={{ ...v, t: 'points' }}><Svg w={240} h={170} label="The rows drawn as points">
    <path className="pv-axis" d="M8,4 V160 H236" />
    {(v.c as number[][]).map(([x, y, k], i) => <circle key={i} className={`pv-dot t-${TONES[(k ?? 0) % 4]}`} r={4} style={{ transform: `translate(${px(16 + x * 212)}, ${px(152 - y * 140)})` }} />)}
  </Svg></Box>
);

function Curve({ v }: { v: View }) {
  const lines = v.c as [string, number[]][], all = lines.flatMap((l) => l[1]), lo = Math.min(...all), hi = Math.max(...all), W = 300, H = 120;
  const pt = (ys: number[], y: number, i: number) => `${10 + (i / Math.max(1, ys.length - 1)) * (W - 20)},${H - 8 - ((y - lo) / (hi - lo || 1)) * (H - 24)}`;
  const f = (x: number) => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toPrecision(3));
  return (
    <Box v={{ ...v, t: 'from first to last' }}>
      <Svg w={W} h={H} label="Values over time"><path className="pv-axis" d={`M8,4 V${H - 4} H${W - 4}`} />
        {lines.map(([n, ys], i) => <polyline key={n} className={`pv-line t-${TONES[i % 4]}`} points={ys.map((y, k) => pt(ys, y, k)).join(' ')} />)}
      </Svg>
      <p className="pv-key">{lines.map(([n, ys], i) => <span key={n} className={`t-${TONES[i % 4]}`}><i className="k-line" /> {lines.length > 1 ? `${n}: ` : ''}{f(ys[0])} → {f(ys[ys.length - 1])} </span>)}</p>
    </Box>
  );
}

function Spans({ v }: { v: View }) {
  const c = v.c as [number, number][], lo = Math.min(...c.map((x) => x[0])), hi = Math.max(...c.map((x) => x[1])), W = 360, k = (W - 24) / (hi - lo || 1);
  return <Box v={v}><Svg w={W} h={c.length * 24 + 24} label="Intervals on a number line">
    <path className="pv-axis" d={`M8,${c.length * 24 + 4} H${W - 8}`} />
    {c.map(([a, b], i) => <g key={i} className={`pv-span${has(v.w, i) ? ' w' : ''}`}><rect x={12 + (a - lo) * k} y={i * 24 + 2} width={Math.max(4, (b - a) * k)} height={18} rx={6} /><text x={12 + ((a + b) / 2 - lo) * k} y={i * 24 + 15}>{a}–{b}</text></g>)}
    <text className="st" x={8} y={c.length * 24 + 19}>{lo}</text><text className="en" x={W - 8} y={c.length * 24 + 19}>{hi}</text>
  </Svg></Box>;
}

// ---- simple blocks ----
const Chips = ({ v }: { v: View }) => (
  <Box v={v}><div className="pv-chips">
    {(v.c as any[]).map((x, i) => v.k === 'set' ? <span key={x} className={`pv-chip${has(v.w, i) ? ' w' : ''}`}>{x}</span>
      : <span key={x[0]} className={`pv-chip${has(v.w, i) ? ' w' : has(v.r, i) ? ' r' : ''}`}>{v.k === 'vals' ? <><b>{x[0]}</b> = {x[1]}</> : <><b>{x[0]}</b><i>→</i>{x[1]}</>}</span>)}
    {v.more && <span className="pv-chip">+{v.more} more</span>}
    {v.c.length === 0 && <span className="pv-empty">empty</span>}
  </div></Box>
);

const Rows = ({ v }: { v: View }) => (
  <Box v={v}><div className="pv-rows">{(v.c as string[][]).map((r, i) => <div key={i} className={has(v.w, i) ? 'w' : v.at === i ? 'at' : ''}><span className="pv-idx2">{i}</span>{r.map((x, j) => <span key={j} className="pv-chip">{x}</span>)}{!r.length && <span className="pv-empty">empty</span>}</div>)}
    {v.more && <span className="pv-empty">and {v.more} more</span>}</div></Box>
);

const Layers = ({ v }: { v: View }) => (
  <Box v={{ ...v, t: `${v.t}${v.p ? `, ${Number(v.p).toLocaleString('en-US')} numbers to learn` : ''}` }} wide>
    <ol className="pv-pipe">{(v.c as [string, string, string, number, number][]).map(([n, t, d, p, fr], i) => (
      <li key={i} className={fr ? 'ice' : p ? 'on' : ''}><b>{t}</b>{d && <span>{d}</span>}{n && <i>{n}</i>}{p > 0 && <i>{p.toLocaleString('en-US')}{fr ? ', frozen' : ''}</i>}</li>
    ))}{v.more && <li>…</li>}</ol>
  </Box>
);

const Pipe = ({ v }: { v: View }) => <Box v={v} wide><ol className={`pv-pipe${v.side ? ' side' : ''}`}>{(v.c as string[][]).map(([n, t, c], i) => <li key={i} className="on"><b>{t}</b>{c && <span>{c}</span>}{n && <i>{n}</i>}</li>)}</ol></Box>;
const Thing = ({ v }: { v: View }) => <Box v={{ ...v, t: undefined }}><div className={`pv-thing${v.on ? ' on' : ''}`}><b>{v.t}</b>{(v.c as string[][]).map(([a, b]) => <span key={a}>{a} = {b}</span>)}<i>{v.on ? 'fitted' : 'not fitted yet'}</i></div></Box>;
const Chat = ({ v }: { v: View }) => <Box v={v} wide><ul className="pv-chat">{(v.c as [string, string][]).map(([who, t], i) => <li key={i} className={`w-${who.split(' ')[0]}`}><i>{who}</i>{t || '(empty)'}</li>)}</ul></Box>;

interface Size { x: number; y: number }
function draw(v: View, keys: string[] | undefined, size: Size) {
  switch (v.k) {
    case 'arr': return <Arr v={v} keys={keys} />;
    case 'mat': return <Mat v={v} />;
    case 'ten': return <Heat v={v} />;
    case 'table': return <TableView v={v} />;
    case 'list': return <Linked v={v} size={size} />;
    case 'tree': return <Tree v={v} size={size} />;
    case 'graph': return <Graph v={v} />;
    case 'calls': return <Calls v={v} />;
    case 'hist': return <Hist v={v} />;
    case 'scatter': return <Scatter v={v} />;
    case 'curve': return <Curve v={v} />;
    case 'spans': return <Spans v={v} />;
    case 'rows': return <Rows v={v} />;
    case 'layers': return <Layers v={v} />;
    case 'pipe': return <Pipe v={v} />;
    case 'box': return <Thing v={v} />;
    case 'chat': return <Chat v={v} />;
    default: return <Chips v={v} />;
  }
}

// Each array cell keeps a key while its value moves, so a swap is seen as two boxes changing places.
function trackCells(pic: Pic) {
  const last: Record<string, { c: string[]; k: string[] }> = {};
  let id = 0;
  return pic.ticks.map((t) => {
    const out: Record<number, string[]> = {};
    for (const i of t.v) {
      const v = pic.views[i];
      if (v.k !== 'arr') continue;
      const was = last[v.n!], c: string[] = v.c;
      const k: (string | undefined)[] = c.map((x, j) => (was && was.c[j] === x ? was.k[j] : undefined));
      if (was) {
        const free = was.k.map((q, j) => [q, was.c[j]] as const).filter(([q]) => !k.includes(q));
        c.forEach((x, j) => { if (k[j]) return; const at = free.findIndex(([, y]) => y === x); if (at >= 0) k[j] = free.splice(at, 1)[0][0]; });
      }
      const done = k.map((q) => q ?? `c${id++}`);
      last[v.n!] = { c, k: done };
      out[i] = done;
    }
    return out;
  });
}

// Node pictures keep one size for the whole step, so the drawing does not jump as it grows.
function sizes(pic: Pic) {
  const m: Record<string, Size> = {};
  for (const v of pic.views) if (v.k === 'list' || v.k === 'tree') {
    const s = (m[v.k + (v.n ?? '')] ??= { x: 0, y: 0 });
    if (v.nodes!.some((n) => n[2] > 11)) continue; // a very wide tree sizes itself
    for (const n of v.nodes!) { s.x = Math.max(s.x, n[2]); s.y = Math.max(s.y, n[3]); }
  }
  return m;
}

export default function Picture({ pic, f }: { pic: Pic; f: number }) {
  const keys = useMemo(() => trackCells(pic), [pic]);
  const size = useMemo(() => sizes(pic), [pic]);
  const ref = useRef<HTMLDivElement>(null), tall = useRef({ pic, h: 0 });
  const t = pic.ticks[f];
  // never shrink while one step plays: the code below should not jump up and down
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (tall.current.pic !== pic) tall.current = { pic, h: 0 };
    el.style.minHeight = '';
    tall.current.h = Math.max(tall.current.h, el.offsetHeight);
    el.style.minHeight = `${tall.current.h}px`;
  }, [pic, f]);
  const one = (i: number) => { const v = pic.views[i]; return <div key={`${v.k}-${v.n ?? ''}`} className={`pv-slot s-${v.k}`}>{draw(v, keys[f][i], size[v.k + (v.n ?? '')] ?? { x: 0, y: 0 })}</div>; };
  const [a, op, b] = t.f ?? [0, '', 0];
  return (
    <div ref={ref} className="pic">
      {t.f ? <>
        <div className="pv-flow">
          {t.v.slice(0, a).map(one)}
          {op && <div className="pv-op" key="op"><span>{op}</span><b aria-hidden="true">➜</b></div>}
          <div className="pv-out">{t.v.slice(a, a + b).map(one)}</div>
        </div>
        {t.v.slice(a + b).map(one)}
      </> : t.v.length ? t.v.map(one) : <span className="pv-empty">Nothing to draw yet</span>}
    </div>
  );
}
