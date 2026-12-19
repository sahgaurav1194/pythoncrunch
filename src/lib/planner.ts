// Browser side of the job-posting study plan (/plan/), loaded only when a plan is made or a saved plan is shown.
// match(): finds skills in a pasted posting (whole-word terms from src/lib/skills.ts, no server).
// build(): turns matched skills into a week-by-week plan within the learner's hours, skipping finished lessons.
import type { PlanData, PlanLesson } from './plan';

export type Picked = [id: string, score: number][];
export interface Saved { t: string; r: string; w: number; h: number; s: Picked; made: number }
export interface Week { n: number; minutes: number; groups: { skill: string; lessons: PlanLesson[] }[]; iq: [string, string][]; games: [string, string][] }
export interface Plan { weeks: Week[]; more: { skill: string; left: number; href: string }[]; total: number }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
export const norm = (t: string) => ' ' + t.toLowerCase().replace(/[‘’]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ') + ' ';
export const hits = (text: string, term: string) => (text.match(new RegExp(`(?<![a-z0-9+#])${esc(term)}(?![a-z0-9+#])`, 'g')) || []).length;

/** Skills a posting asks for, plus the skills they build on (score 0.5), and the role it is most likely for. */
export function match(posting: string, d: PlanData): { picked: Picked; role: string } {
  const text = norm(posting);
  const score = new Map<string, number>();
  for (const s of d.skills) {
    const n = s.terms.reduce((a, t) => a + hits(text, t), 0);
    if (n) score.set(s.id, Math.min(6, n));
  }
  addNeeds(score, d);
  // role: the title words that appear earliest (postings usually open with the title)
  let role = '', best = Infinity;
  for (const r of d.roles) for (const t of r.terms) {
    const i = text.search(new RegExp(`(?<![a-z0-9])${esc(t)}(?![a-z0-9])`));
    if (i >= 0 && i < best) { best = i; role = r.slug; }
  }
  return { picked: [...score], role };
}

export function addNeeds(score: Map<string, number>, d: PlanData) {
  const byId = new Map(d.skills.map((s) => [s.id, s]));
  const stack = [...score.keys()];
  while (stack.length) for (const n of byId.get(stack.pop()!)?.needs ?? []) if (!score.has(n)) { score.set(n, 0.5); stack.push(n); }
}

/** Week-by-week plan. About three quarters of the time goes to lessons, the rest to interview questions and games. */
export function build(s: Saved, d: PlanData, done: Record<string, 1>): Plan {
  const byId = new Map(d.skills.map((x) => [x.id, x]));
  const order = s.s.filter(([id]) => byId.has(id))
    .sort((a, b) => byId.get(a[0])!.level - byId.get(b[0])!.level || b[1] - a[1] || d.skills.indexOf(byId.get(a[0])!) - d.skills.indexOf(byId.get(b[0])!));
  const used = new Set<number>();
  const lists = order.map(([id, sc]) => {
    const ls = byId.get(id)!.lessons.filter((i) => !used.has(i));
    ls.forEach((i) => used.add(i));
    return { id, w: Math.max(sc, 0.5), ls, need: ls.reduce((a, i) => a + (done[d.lessons[i].key] ? 0 : d.lessons[i].minutes), 0) };
  });
  // share the lesson minutes by score; a skill that needs less than its share gives the rest back
  let left = s.w * s.h * 60 * 0.75;
  const share = new Map<string, number>();
  let open = lists.filter((l) => l.need > 0);
  for (;;) {
    const W = open.reduce((a, l) => a + l.w, 0), fit = open.filter((l) => l.need <= (left * l.w) / W);
    if (!fit.length || !W) { open.forEach((l) => share.set(l.id, (left * l.w) / W)); break; }
    fit.forEach((l) => { share.set(l.id, l.need); left -= l.need; });
    open = open.filter((l) => !fit.includes(l));
    if (!open.length) break;
  }
  const seq: { skill: string; l: PlanLesson }[] = [], more: Plan['more'] = [];
  for (const l of lists) {
    const sk = byId.get(l.id)!;
    let m = share.get(l.id) ?? 0, taken = 0;
    for (const i of l.ls) {
      const les = d.lessons[i];
      if (done[les.key]) { seq.push({ skill: sk.name, l: les }); continue; } // finished lessons stay, ticked, for free
      if (m >= les.minutes || taken < 2) { seq.push({ skill: sk.name, l: les }); m -= les.minutes; taken++; }
    }
    const rest = l.ls.filter((i) => !seq.some((x) => x.l === d.lessons[i])).length;
    if (rest) more.push({ skill: sk.name, left: rest, href: `/${d.lessons[l.ls[0]].key.split('/')[0]}/` });
  }
  // split into weeks by the running total of minutes still to do
  const todo = (l: PlanLesson) => (done[l.key] ? 0 : l.minutes);
  const total = seq.reduce((a, x) => a + todo(x.l), 0) || 1;
  const weeks: Week[] = Array.from({ length: s.w }, (_, i) => ({ n: i + 1, minutes: 0, groups: [], iq: [], games: [] }));
  let acc = 0;
  seq.forEach((x) => {
    const wk = weeks[Math.min(s.w - 1, Math.floor(((acc + todo(x.l) / 2) / total) * s.w))];
    const g = wk.groups[wk.groups.length - 1];
    if (g && g.skill === x.skill) g.lessons.push(x.l); else wk.groups.push({ skill: x.skill, lessons: [x.l] });
    wk.minutes += todo(x.l); acc += todo(x.l);
  });
  const byName = new Map(d.skills.map((x) => [x.name, x]));
  for (const wk of weeks) {
    for (const g of wk.groups) {
      const sk = byName.get(g.skill)!;
      if (wk.iq.length < 4) wk.iq.push(...sk.iq.slice(0, 2).filter((q) => !wk.iq.some((y) => y[1] === q[1])));
      if (wk.games.length < 2 && sk.games[0] && !weeks.some((w) => w.games.some((y) => y[1] === sk.games[0][1]))) wk.games.push(sk.games[0]);
    }
    wk.iq = wk.iq.slice(0, 4);
  }
  return { weeks, more, total: seq.length };
}

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
/** Share link: the plan's settings and skills (never the posting) in the URL hash. */
export const toHash = (s: Saved) => '#p=' + b64(JSON.stringify({ t: s.t, r: s.r, w: s.w, h: s.h, s: s.s }));
export function fromHash(h: string): Saved | null {
  const m = h.match(/^#p=([\w-]+)$/);
  if (!m) return null;
  try {
    const o = JSON.parse(unb64(m[1]));
    if (!Array.isArray(o.s)) return null;
    return { t: String(o.t || '').slice(0, 80), r: String(o.r || ''), w: Math.min(26, Math.max(1, +o.w || 4)), h: Math.min(40, Math.max(1, +o.h || 5)), s: o.s.filter((x: unknown) => Array.isArray(x) && typeof x[0] === 'string').map((x: [string, number]) => [x[0], Math.min(6, +x[1] || 1)]), made: Date.now() };
  } catch { return null; }
}
