// "See your own mistake" for SQL. Same idea as public/practice/mistake.py:
// 1. Find the smallest edit to the learner's OWN query that gives the expected rows: differences from the model
//    query applied one or two (or one clause) at a time, plus common slips (= NULL, wrong join, wrong aggregate...).
//    Every candidate is really run, so a clause is only blamed when changing it makes the answer correct. It must also
//    match the model query on shuffled copies of the tables, so a fix that is right only by luck is not shown.
// 2. Run both queries clause by clause, in the order SQL runs them (FROM, WHERE, GROUP BY, HAVING, SELECT,
//    ORDER BY, LIMIT), and find the first clause whose rows differ.
// No small edit: both queries are shown clause by clause and nothing is blamed.
// Plain functions, no imports at run time: scripts/test_sql_mistake.mjs runs them in Node.
import type { Cell, SqlResult } from './runners';

export interface SqlStage { label: string; from: number; to: number; res: SqlResult }
export interface SqlPair { label: string; yours: SqlStage | null; right: SqlStage | null; mine: SqlResult; correct: SqlResult; extra: number[]; missing: number[] }
export interface SqlMistake {
  mode: 'fix' | 'both'; say: string; sql: string; solution: string;
  stages: SqlPair[]; at: number;
  fixes: { line: number; old: string; new: string }[];
}
export interface SqlTask { solution: string; check?: string | null; ordered?: boolean; expected?: { cols: string[]; rows: Cell[][] } }
/** Runs SQL on a fresh copy of the exercise's tables, after `first` when given. */
type Run = (sql: string, first?: string) => SqlResult;
type Same = (got: SqlResult, want: { cols: string[]; rows: Cell[][] }, ordered: boolean) => boolean;

// ---------- reading SQL ----------
interface Tok { t: string; k: string; s: number; e: number; d: number } // text, lower-case text, start, end, bracket depth
const RE = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"[^"]*"|`[^`]*`|\d+(?:\.\d+)?|[A-Za-z_]\w*|<=|>=|<>|!=|==|\|\||\S/g;

export function tokens(sql: string): Tok[] {
  const out: Tok[] = [];
  let d = 0;
  for (const m of sql.matchAll(RE)) {
    const t = m[0];
    if (t.startsWith('--') || t.startsWith('/*')) continue;
    if (t === ')') d--;
    out.push({ t, k: /^['"`]/.test(t) ? t : t.toLowerCase(), s: m.index, e: m.index + t.length, d });
    if (t === '(') d++;
  }
  return out;
}

/** Statements as [first token, last token + 1), without their semicolons. */
function statements(tk: Tok[]) {
  const out: [number, number][] = [];
  let a = 0;
  tk.forEach((t, i) => { if (t.k === ';' && t.d <= 0) { if (i > a) out.push([a, i]); a = i + 1; } });
  if (a < tk.length) out.push([a, tk.length]);
  return out;
}

const CLAUSE: Record<string, string> = { select: 'SELECT', from: 'FROM', where: 'WHERE', group: 'GROUP BY', having: 'HAVING', window: 'WINDOW', order: 'ORDER BY', limit: 'LIMIT' };

/** The stages of a query: what to run to see the rows after each clause. */
function plan(sql: string, check?: string | null) {
  const tk = tokens(sql), sts = statements(tk);
  const out: { label: string; from: number; to: number; q: string }[] = [];
  const text = (a: number, b: number) => (b > a ? sql.slice(tk[a].s, tk[b - 1].e) : '');
  const word = (i: number) => tk[i]?.k ?? '';

  const select = (a: number, b: number, before: string, name: string) => {
    const d = tk[a].d, at: Record<string, [number, number]> = {};
    let cur = '', compound = false;
    for (let i = a; i < b; i++) {
      if (tk[i].d !== d) continue;
      if (/^(union|intersect|except)$/.test(tk[i].k)) compound = true;
      const c = CLAUSE[tk[i].k];
      if (c && !at[c]) { if (cur) at[cur][1] = i; at[c] = [i, b]; cur = c; }
    }
    const add = (label: string, c: string, q: string) => {
      const r = c && at[c] ? at[c] : [a, b];
      out.push({ label: name ? `${name}: ${label}` : label, from: tk[r[0]].s, to: tk[r[1] - 1].e, q: before + q });
    };
    if (compound || !at.SELECT) { add(compound ? 'Combined rows' : 'Result', '', text(a, b)); return; }
    const c = (k: string) => (at[k] ? ' ' + text(...at[k]) : '');
    if (at.FROM) {
      const joins = tk.slice(...at.FROM).some((t) => t.d === d && (t.k === 'join' || t.k === ','));
      add(joins ? 'FROM + JOIN' : 'FROM', 'FROM', 'SELECT *' + c('FROM'));
      if (at.WHERE) add('WHERE', 'WHERE', 'SELECT *' + c('FROM') + c('WHERE'));
      if (at['GROUP BY']) {
        const by = text(at['GROUP BY'][0] + 2, at['GROUP BY'][1]);
        const g = `SELECT ${by}, COUNT(*) AS rows_in_group` + c('FROM') + c('WHERE') + c('GROUP BY');
        add('GROUP BY', 'GROUP BY', g);
        if (at.HAVING) add('HAVING', 'HAVING', g + c('HAVING'));
      }
    }
    const sel = text(...at.SELECT) + c('FROM') + c('WHERE') + c('GROUP BY') + c('HAVING') + c('WINDOW');
    add('SELECT', 'SELECT', sel);
    if (at['ORDER BY']) add('ORDER BY', 'ORDER BY', sel + c('ORDER BY'));
    if (at.LIMIT) add('LIMIT', 'LIMIT', sel + c('ORDER BY') + c('LIMIT'));
  };

  sts.forEach(([a, b], n) => {
    const before = n ? sql.slice(0, tk[a].s) : '';
    const last = n === sts.length - 1;
    if (check) {
      const verb = tk.slice(a, b).find((t) => /^(insert|update|delete|create|drop|alter|begin|commit|rollback|select|replace)$/.test(t.k))?.t.toUpperCase() ?? 'Statement';
      out.push({ label: sts.length > 1 ? `${n + 1}. ${verb}` : verb, from: tk[a].s, to: tk[b - 1].e, q: before + text(a, b) + ';\n' + check });
      return;
    }
    if (!last) return;
    if (word(a) !== 'with') { select(a, b, before, ''); return; }
    // WITH name [(cols)] AS ( body ), ... then the main query
    const rec = word(a + 1) === 'recursive', d = tk[a].d;
    let i = a + (rec ? 2 : 1);
    const start = i;
    while (i < b) {
      const name = tk[i].t;
      while (i < b && !(tk[i].k === 'as' && tk[i].d === d)) i++;
      while (i < b && tk[i].k !== '(') i++;
      let j = i + 1;
      while (j < b && !(tk[j].k === ')' && tk[j].d === d)) j++;
      if (j >= b) return;
      const prior = start < i ? sql.slice(tk[start].s, tk[i].s) : '';
      const first = prior.replace(new RegExp(`,?\\s*${name}\\s*(\\([^()]*\\))?\\s*as\\s*(not\\s+)?(materialized\\s*)?$`, 'i'), '');
      const self = tk.slice(i + 1, j).some((t) => t.k === name.toLowerCase());
      const mark = out.length;
      if (!self && word(i + 1) === 'select') select(i + 1, j, before + (first.trim() ? `WITH ${rec ? 'RECURSIVE ' : ''}${first} ` : ''), name);
      if (out.length === mark) out.push({ label: name, from: tk[i].s, to: tk[j].e, q: `${before}${sql.slice(tk[a].s, tk[j].e)} SELECT * FROM ${name} LIMIT 300` });
      i = j + 1;
      if (word(i) !== ',') break;
      i++;
    }
    if (i < b) select(i, b, before + sql.slice(tk[a].s, tk[i].s), '');
  });
  return out;
}

// ---------- candidate edits ----------
interface Edit { s: number; e: number; text: string; cost: number }

/** Model query with its table aliases renamed to the learner's. */
function translate(model: string, mine: string) {
  const names = (sql: string) => {
    const tk = tokens(sql), out: { table: string; alias: string; n: number }[] = [], seen: Record<string, number> = {};
    tk.forEach((t, i) => {
      if (!/^(from|join|,)$/.test(t.k) || !/^[a-z_]/.test(tk[i + 1]?.k ?? '') || tk[i + 1].k in CLAUSE) return;
      const table = tk[i + 1].k, j = tk[i + 2]?.k === 'as' ? i + 3 : i + 2, a = tk[j]?.k ?? '';
      if (t.k === ',' && !/^[a-z_]/.test(a)) return;
      const alias = /^[a-z_]/.test(a) && !/^(on|join|left|right|full|inner|cross|natural|using|union|intersect|except|set)$/.test(a) && !(a in CLAUSE) ? tk[j].t : '';
      seen[table] = (seen[table] ?? 0) + 1;
      out.push({ table, alias, n: seen[table] });
    });
    return out;
  };
  const own = names(mine), map = new Map<string, string>();
  for (const x of names(model)) {
    const y = own.find((o) => o.table === x.table && o.n === x.n);
    if (y?.alias && x.alias && y.alias.toLowerCase() !== x.alias.toLowerCase()) map.set(x.alias.toLowerCase(), y.alias);
  }
  if (!map.size) return model;
  let out = model;
  for (const t of tokens(model).reverse()) if (map.has(t.k)) out = out.slice(0, t.s) + map.get(t.k) + out.slice(t.e);
  return out;
}

/** The differences between two queries, each as one edit to `mine`. */
function hunks(mine: string, model: string): Edit[] {
  const a = tokens(mine), b = tokens(model).filter((t, i, xs) => !(t.k === ';' && i === xs.length - 1));
  while (a.at(-1)?.k === ';') a.pop();
  const eq = (x: Tok, y: Tok) => x.k === y.k || (x.k === '!=' && y.k === '<>') || (x.k === '<>' && y.k === '!=');
  const L = Array.from({ length: a.length + 1 }, () => new Int16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = eq(a[i], b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: Edit[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && eq(a[i], b[j])) { i++; j++; continue; }
    const i0 = i, j0 = j;
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && eq(a[i], b[j]))) {
      if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) i++; else j++;
    }
    const text = j > j0 ? model.slice(b[j0].s, b[j - 1].e) : '';
    const cost = i - i0 + (j - j0);
    if (i > i0) { out.push({ s: a[i0].s, e: a[i - 1].e, text, cost }); continue; }
    // added text: keep it on the line it has in the model query
    const breaks = (x: number) => x > 0 && x < b.length && model.slice(b[x - 1].e, b[x].s).includes('\n');
    if (i0 < a.length && (i0 === 0 || (breaks(j0) && !breaks(j)))) out.push({ s: a[i0].s, e: a[i0].s, text: text + ' ', cost });
    else {
      const p = a[i0 - 1].e;
      out.push({ s: p, e: p, text: (breaks(j0) ? '\n' : ' ') + text + (/^\w/.test(mine.slice(p)) ? ' ' : ''), cost });
    }
  }
  return out;
}

const SWAP: Record<string, string[]> = {
  '=': ['<>', '<', '>', '<=', '>='], '<>': ['='], '!=': ['='], '<': ['<=', '>'], '<=': ['<'], '>': ['>=', '<'], '>=': ['>'],
  and: ['OR'], or: ['AND'], '+': ['-'], '-': ['+'], '*': ['/'], '/': ['*', '* 1.0 /'], asc: ['DESC'], desc: ['ASC'],
  count: ['SUM', 'COUNT(DISTINCT'], sum: ['COUNT', 'AVG'], avg: ['SUM'], min: ['MAX'], max: ['MIN'], lag: ['LEAD'], lead: ['LAG'],
  rank: ['DENSE_RANK', 'ROW_NUMBER'], dense_rank: ['RANK', 'ROW_NUMBER'], row_number: ['RANK', 'DENSE_RANK'],
  distinct: [''], not: [''], in: ['NOT IN'], like: ['NOT LIKE'], exists: ['NOT EXISTS'], between: ['NOT BETWEEN'], having: ['WHERE'], where: ['HAVING'],
};
const WORDS = new Set(('select from where group by having order limit offset as on and or not in is null like between exists case when then else end join left right full inner outer cross using union all intersect except with recursive distinct asc desc over partition rows range preceding following unbounded current row insert into values update set delete create table index view primary key unique check references default integer text real begin commit rollback conflict do nothing excluded window true false glob').split(' '));

function slips(mine: string, model: string): Edit[] {
  const tk = tokens(mine), other = tokens(model), out: Edit[] = [];
  const strings = [...new Set(other.filter((t) => t.t.startsWith("'")).map((t) => t.t))];
  const idents = [...new Set(other.filter((t) => /^[a-z_]/.test(t.k) && !WORDS.has(t.k) && !(t.k in SWAP)).map((t) => t.t))];
  tk.forEach((t, i) => {
    const put = (text: string, cost: number, e = t.e) => out.push({ s: t.s, e, text, cost });
    const next = tk[i + 1]?.k ?? '', prev = tk[i - 1]?.k ?? '';
    if (/^(=|<>|!=|==)$/.test(t.k) && next === 'null') { put(t.k[0] === '=' ? 'IS' : 'IS NOT', 0.5); return; }
    if (t.k === 'is') put(next === 'not' ? 'IS' : 'IS NOT', 2, next === 'not' ? tk[i + 1].e : t.e);
    for (const x of SWAP[t.k] ?? []) {
      if (x.endsWith('(DISTINCT')) { if (next === '(') put(x + ' ', 3, tk[i + 1].e); } else put(x, 2.5);
    }
    if (t.k === 'join' && !/^(left|right|full|cross|outer)$/.test(prev)) put('LEFT JOIN', 2);
    if (t.k === 'left' && next !== '(') put('', 2);
    if (t.k === 'union') put(next === 'all' ? 'UNION' : 'UNION ALL', 2, next === 'all' ? tk[i + 1].e : t.e);
    if (t.k === 'select' && next !== 'distinct') put('SELECT DISTINCT', 2.5);
    if (/^\d+$/.test(t.k)) for (const x of new Set([+t.k + 1, +t.k - 1, 0, 1])) { if (x !== +t.k && x >= 0) put(String(x), 3); }
    if (t.t.startsWith("'")) strings.forEach((x) => x !== t.t && put(x, 2));
    if (/^[a-z_]/.test(t.k) && !WORDS.has(t.k) && !(t.k in SWAP)) idents.forEach((x) => x.toLowerCase() !== t.k && put(x, 3.5));
    if (t.k === 'order' && next === 'by') {
      let j = i + 2;
      while (j < tk.length && !(tk[j].d < t.d) && !(tk[j].d === t.d && /^(limit|rows|range|;|,)$/.test(tk[j].k))) j++;
      if (!/^(asc|desc)$/.test(tk[j - 1].k)) out.push({ s: tk[j - 1].e, e: tk[j - 1].e, text: ' DESC', cost: 2.2 });
    }
  });
  return out;
}

const patch = (sql: string, es: Edit[]) => [...es].sort((x, y) => y.s - x.s).reduce((q, e) => q.slice(0, e.s) + e.text + q.slice(e.e), sql);

/** Stop an endless recursive WITH (it would freeze the page): cap the rows of each of its bodies. */
export function capped(sql: string, max = 2000) {
  const tk = tokens(sql);
  const r = tk.findIndex((t) => t.k === 'recursive');
  if (r < 0) return sql;
  const d = tk[r].d, ends: number[] = [];
  for (let i = r + 1, open = false, own = false; i < tk.length; i++) {
    if (open && tk[i].d === d + 1 && tk[i].k === 'limit') own = true;
    if (tk[i].d !== d) continue;
    if (tk[i].k === '(' && tk[i - 1].k === 'as') { open = true; own = false; }
    else if (tk[i].k === ')' && open) { if (!own) ends.push(tk[i].s); open = false; }
    else if (/^(select|insert|update|delete)$/.test(tk[i].k)) break;
  }
  return ends.reverse().reduce((q, p) => q.slice(0, p) + `\nLIMIT ${max}` + q.slice(p), sql);
}

/** SQL that shuffles the exercise's tables: a third of the rows gone, or each column's values moved to other rows. */
function shuffles(run: Run): string[] {
  const names = run("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").rows.map((r) => String(r[0]));
  const move = (by: (c: number) => number) => names.map((t) => {
    const cols = run(`SELECT name, pk FROM pragma_table_info('${t}')`).rows.filter((r) => !r[1]).map((r) => String(r[0]));
    const n = Number(run(`SELECT COUNT(*) FROM "${t}"`).rows[0]?.[0] ?? 0);
    if (!cols.length || n < 2) return '';
    const set = cols.map((c, k) => `"${c}" = (SELECT v."${c}" FROM _v v WHERE v._n = ((SELECT m._n FROM _v m WHERE m._r = "${t}".rowid) + ${by(k)}) % ${n})`);
    return `CREATE TEMP TABLE _v AS SELECT rowid AS _r, ROW_NUMBER() OVER (ORDER BY rowid) - 1 AS _n, * FROM "${t}"; UPDATE OR IGNORE "${t}" SET ${set.join(', ')}; DROP TABLE _v;`;
  }).join('\n');
  const drop = (k: number) => names.map((t) => `DELETE FROM "${t}" WHERE rowid % 3 = ${k};`).join('\n');
  return [drop(0), drop(1), move((c) => c + 1), move((c) => 2 * c + 1), drop(2) + move((c) => c)].filter((v) => v && !run('SELECT 1', v).error);
}

function findFix(run: Run, same: Same, sql: string, model: string, task: SqlTask, until: number): Edit[] | null {
  const seen = new Set([sql]);
  const end = task.check ? ';\n' + task.check : '';
  let copies: { first: string; want: SqlResult }[] | null = null;
  const lucky = (q: string) => {
    copies ??= shuffles(run).map((first) => ({ first, want: run(task.solution + end, first) })).filter((c) => !c.want.error);
    return !copies.every((c) => same(run(q, c.first), c.want, false));
  };
  const most = Math.max(8, tokens(model).length * 0.6); // changing more than this is a rewrite, not a fix
  const works = (es: Edit[]) => {
    if (es.reduce((n, e) => n + e.cost, 0) > most) return false;
    const q = patch(sql, es);
    if (seen.has(q)) return false;
    seen.add(q);
    const full = q + end;
    return same(run(full), task.expected!, !!task.ordered) && !lucky(full);
  };
  const hs = hunks(sql, model);
  for (const e of [...hs, ...slips(sql, model)].sort((x, y) => x.cost - y.cost)) {
    if (Date.now() > until) return null;
    if (works([e])) return [e];
  }
  // every difference inside one clause
  const tk = tokens(sql), clause = (e: Edit) => tk.findLastIndex((t) => t.k in CLAUSE && t.s <= e.s && t.e <= Math.max(e.s, t.s + 1) + t.t.length);
  const groups = new Map<number, Edit[]>();
  for (const h of hs) groups.set(clause(h), [...(groups.get(clause(h)) ?? []), h]);
  if (groups.size > 1 || hs.length <= 4) for (const g of groups.values()) if (g.length > 1 && works(g)) return g;
  const pairs = hs.flatMap((x, i) => hs.slice(i + 1).map((y) => [x, y])).sort((p, q) => p[0].cost + p[1].cost - q[0].cost - q[1].cost);
  if (hs.length > 2) { // with just two differences, "fixing" both is simply our query
    for (const p of pairs) {
      if (Date.now() > until) return null;
      if (works(p)) return p;
    }
  } else if (hs.length === 2 && hs[0].cost + hs[1].cost <= 8 && works(hs)) return hs;
  return null;
}

// ---------- comparing ----------
const NONE: SqlResult = { cols: [], rows: [] };
const cell = (v: Cell) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);

/** Indexes of the rows of `a` that `b` doesn't have (counting duplicates). */
function only(a: SqlResult, b: SqlResult) {
  const left = new Map<string, number>(), key = (r: Cell[]) => JSON.stringify(r.map(cell));
  b.rows.forEach((r) => left.set(key(r), (left.get(key(r)) ?? 0) + 1));
  return a.rows.flatMap((r, i) => { const n = left.get(key(r)) ?? 0; if (n) { left.set(key(r), n - 1); return []; } return [i]; });
}

function pair(mine: SqlStage[], right: SqlStage[]): SqlPair[] {
  const out: SqlPair[] = [];
  let i = 0, j = 0, a = NONE, b = NONE;
  const base = (l: string) => l.replace('FROM + JOIN', 'FROM').replace(/^\d+\. /, '');
  while (i < mine.length || j < right.length) {
    const x = mine[i], y = right[j];
    let m: SqlStage | null = null, r: SqlStage | null = null;
    if (x && y && base(x.label) === base(y.label)) { m = x; r = y; i++; j++; }
    else if (y && (!x || right.slice(j).some((s) => base(s.label) === base(x.label)))) { r = y; j++; }
    else { m = x; i++; }
    if (m) a = m.res;
    if (r) b = r.res;
    out.push({ label: (r ?? m)!.label, yours: m, right: r, mine: a, correct: b, extra: a.error ? [] : only(a, b), missing: a.error ? [] : only(b, a) });
  }
  return out;
}

const rows = (n: number) => `${n} row${n === 1 ? '' : 's'}`;

function describe(p: SqlPair): string {
  const what = p.label.replace(/^(.*): (.*)$/, '$2 (inside $1)');
  if (/syntax error|incomplete input|unrecognized token/.test(p.mine.error ?? '')) return `SQL can't read your query yet: \`${p.mine.error}\`.`;
  if (p.mine.error) return `Your query stops at ${what}: \`${p.mine.error}\`.`;
  if (!p.yours && /^(\d+\. )?(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|REPLACE|BEGIN|COMMIT|ROLLBACK)$/.test(p.label)) return `Your SQL is missing the ${what.replace(/^\d+\. /, '')} step.`;
  if (!p.yours) return `Your query has no ${what}. ${p.missing.length || p.extra.length ? `You have ${rows(p.mine.rows.length)} here; there should be ${rows(p.correct.rows.length)}.` : 'The rows come out in a different order.'}`;
  if (!p.right) return `Your ${what} should not be there. It leaves ${rows(p.mine.rows.length)} instead of ${rows(p.correct.rows.length)}.`;
  if (p.mine.cols.length !== p.correct.cols.length && p.mine.rows.length && p.correct.rows.length) return `After ${what}, you have ${p.mine.cols.length} column${p.mine.cols.length === 1 ? '' : 's'}. There should be ${p.correct.cols.length}.`;
  if (!p.extra.length && !p.missing.length) return `After ${what}, your rows are right but in a different order.`;
  if (p.mine.rows.length === p.correct.rows.length) return `After ${what}, you have the right number of rows, but ${rows(p.extra.length)} ${p.extra.length === 1 ? 'has' : 'have'} different values.`;
  const bits = [p.extra.length && `${rows(p.extra.length)} should not be there`, p.missing.length && `${rows(p.missing.length)} ${p.missing.length === 1 ? 'is' : 'are'} missing`].filter(Boolean).join(' and ');
  return `After ${what}, you have ${rows(p.mine.rows.length)}. There should be ${p.correct.rows.length}: ${bits}.`;
}

export function explainSql(raw: Run, same: Same, sql: string, task: SqlTask, ms = 3000): SqlMistake {
  const run: Run = (q, first) => raw(capped(q), first);
  const final = (q: string) => run(q + (task.check ? ';\n' + task.check : ''));
  const stages = (q: string): SqlStage[] => {
    const broken = !!final(q).error, out: SqlStage[] = [];
    for (const p of plan(q, task.check)) {
      const res = run(p.q);
      if (res.error && !broken) continue; // our helper query failed, not the learner's (e.g. GROUP BY 1)
      out.push({ label: p.label, from: p.from, to: p.to, res });
      if (res.error) break;
    }
    if (broken && !out.at(-1)?.res.error) out.push({ label: 'Result', from: 0, to: q.length, res: final(q) });
    return out;
  };
  const model = translate(task.solution, sql);
  const fix = findFix(run, same, sql, model, task, Date.now() + ms);
  if (fix) {
    const good = patch(sql, fix);
    const ps = pair(stages(sql), stages(good));
    const strict = (p: SqlPair) => !!task.ordered && /ORDER BY|LIMIT|Combined|^\d*\.? ?[A-Z]+$/.test(p.label) && !/FROM|WHERE|GROUP|HAVING|SELECT/.test(p.label);
    let at = ps.findIndex((p) => p.mine.error || !same(p.mine, p.correct, strict(p)));
    if (at < 0) {
      const mine = final(sql), correct = final(good);
      ps.push({ label: 'Result', yours: { label: 'Result', from: 0, to: sql.length, res: mine }, right: { label: 'Result', from: 0, to: good.length, res: correct }, mine, correct, extra: only(mine, correct), missing: only(correct, mine) });
      at = ps.length - 1;
    }
    const line = (q: string, p: number) => q.slice(0, p).split('\n').length - 1;
    const was = sql.split('\n'), now = good.split('\n');
    // edits that touch the same lines are shown together
    const spans: { a: number; b: number; grow: number }[] = [];
    for (const e of [...fix].sort((x, y) => x.s - y.s)) {
      const a = line(sql, e.s), b = line(sql, e.e), grow = e.text.split('\n').length - 1 - (b - a), prev = spans.at(-1);
      if (prev && a <= prev.b) { prev.b = Math.max(prev.b, b); prev.grow += grow; } else spans.push({ a, b, grow });
    }
    let shift = 0;
    const fixes = spans.map(({ a, b, grow }) => {
      const r = { line: a + 1, old: was.slice(a, b + 1).join('\n'), new: now.slice(a + shift, b + 1 + shift + grow).map((x) => x.replace(/(\S) {2,}/g, '$1 ').trimEnd()).join('\n') };
      shift += grow;
      return r;
    });
    return { mode: 'fix', say: describe(ps[at]), sql, solution: task.solution, stages: ps, at, fixes };
  }
  const res = final(sql);
  return {
    mode: 'both', sql, solution: task.solution, fixes: [],
    say: res.error ? `Your query stops with \`${res.error}\`, and it needs more than a small fix. Compare the clauses with ours.`
      : 'There is no single clause to blame: your query needs more than a small fix. Compare both, clause by clause.',
    stages: pair(stages(sql), stages(task.solution)), at: -1,
  };
}
