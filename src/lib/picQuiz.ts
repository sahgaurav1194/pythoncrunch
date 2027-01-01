// "What happens next?": one question per step about the next move in its picture, made from the recorded run.
// The right answer is the value the code really gives; the wrong ones are values the same name has at other times.
import type { Pic } from '../components/Picture';

export interface PicQuiz { at: number; ask: string; list: string[] }

// every plain value a tick shows by name: loose values, pointers into arrays, pointers to nodes
function named(pic: Pic, i: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of pic.ticks[i]?.v ?? []) {
    const v = pic.views[k];
    if (v.k === 'vals') for (const [n, x] of v.c) out[n] = x;
    else if (v.k === 'arr') for (const [n, x] of Object.entries(v.p ?? {})) out[n] = String(x);
    else if (v.k === 'list' && v.p) for (const [n, x] of Object.entries(v.p)) { const node = v.nodes!.find((q) => q[0] === x); if (node) out[n] = node[1]; }
  }
  return out;
}

export function picQuiz(pic: Pic, code: string): PicQuiz | null {
  const n = pic.ticks.length;
  if (n < 8) return null;
  const lines = code.split('\n');
  const all = pic.ticks.map((_, i) => named(pic, i));
  let best: PicQuiz | null = null, far = Infinity;
  for (let i = 4; i < n - 1; i++) {
    const t = pic.ticks[i];
    if (t.o || t.l.length !== 1 || /^(Call|The same)/.test(t.s) || / returns | is done/.test(t.s)) continue;
    for (const [name, x] of Object.entries(all[i])) {
      const was = all[i - 1][name];
      const src = lines[t.l[0] - 1] ?? '';
      // the line must set this name, and the value must be short and not plain to see in the line itself
      if (was === undefined || was === x || x.length > 12 || !new RegExp(`(^|[\\s,;])${name.replace(/[.]/g, '\\.')}\\b[^=<>!]*=(?!=)`).test(src)) continue;
      const others = [...new Set([was, ...all.map((a) => a[name])].filter((y): y is string => y !== undefined && y !== x && y.length <= 12))];
      if (/^-?\d+$/.test(x)) for (const d of [1, -1, 2]) { const y = String(+x + d); if (!others.includes(y) && !(+y < 0 && +x >= 0)) others.push(y); }
      if (others.length < 2) continue;
      const away = Math.abs(i - n * 0.5);
      if (away < far) { far = away; best = { at: i, ask: `Line ${t.l[0]} runs next. What will \`${name}\` be?`, list: [x, ...others.slice(0, 2)] }; }
    }
  }
  return best;
}
