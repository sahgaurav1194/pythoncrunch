// Checks "See your own mistake" for SQL (src/lib/sqlMistake.ts) on every SQL exercise.
//   node scripts/test_sql_mistake.mjs        # hand-written wrong queries, each with the clause where it should split
//   node scripts/test_sql_mistake.mjs --bank # also break every exercise's solution in small ways (-v prints each)
import { readFileSync } from 'node:fs';
import initSqlJs from 'sql.js';
import { capped, explainSql, tokens } from '../src/lib/sqlMistake.ts';
import { sameRows } from '../src/lib/runners.ts';

const S = await initSqlJs();
const ex = {};
for (const f of ['sql', 'iq']) {
  for (const [k, x] of Object.entries(JSON.parse(readFileSync(new URL(`../src/generated/practice/${f}.json`, import.meta.url))))) if (x.lang === 'sql') ex[k] = x;
}
const runner = (x) => (q, first) => {
  const db = new S.Database();
  try { db.run(x.setup); if (first) db.run(first); const r = db.exec(capped(q)).at(-1); return r ? { cols: r.columns, rows: r.values } : { cols: [], rows: [] }; }
  catch (e) { return { cols: [], rows: [], error: e.message }; } finally { db.close(); }
};
const wrong = (x, q) => !sameRows(runner(x)(q + (x.check ? ';\n' + x.check : '')), x.expected, !!x.ordered);

// [exercise, wrong query, mode, clause where the rows split, text in the explanation]
const CASES = [
  ['left-and-right-join', 'SELECT c.name FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL', 'fix', 'FROM + JOIN', 'missing'],
  ['left-and-right-join', 'SELECT cu.name FROM customers cu LEFT JOIN orders ord ON ord.customer_id = cu.id WHERE ord.id = NULL', 'fix', 'WHERE', 'missing'],
  ['null-three-valued-logic', 'SELECT name FROM employees\nWHERE dept_id <> 1\nORDER BY name;', 'fix', 'WHERE', 'missing'],
  ['having-vs-where', 'SELECT dept_id, SUM(salary) AS total\nFROM employees\nWHERE dept_id IS NOT NULL\nGROUP BY dept_id\nORDER BY dept_id;', 'fix', 'HAVING', 'no HAVING'],
  ['order-by-and-limit', 'SELECT name, hired FROM employees ORDER BY hired LIMIT 3;', 'fix', 'ORDER BY', 'different order'],
  ['group-by', 'SELECT dept_id, COUNT(*) AS n, ROUND(SUM(salary)) AS avg_salary\nFROM employees\nWHERE dept_id IS NOT NULL\nGROUP BY dept_id\nORDER BY dept_id;', 'fix', 'SELECT', 'different values'],
  ['and-or-not', "SELECT id FROM orders\nWHERE status = 'paid' AND (amount >= 200 OR status = 'refunded')\nORDER BY id;", 'fix', 'WHERE', ''],
  ['where-filters', 'SELECT name, salary FROM employe WHERE dept_id = 1 AND salary > 100000', 'fix', 'FROM', 'no such table'],
  ['top-n-per-group', 'WITH r AS (\n  SELECT dept_id, name, salary,\n    ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary, name) AS rn\n  FROM employees\n  WHERE dept_id IS NOT NULL\n)\nSELECT dept_id, name, salary FROM r WHERE rn = 1 ORDER BY dept_id;', 'fix', 'r: SELECT', 'inside r'],
  ['insert-update-delete', "UPDATE orders SET amount = amount * 1.1\nWHERE customer_id IN (SELECT id FROM customers WHERE city = 'Pune');", 'fix', 'UPDATE', 'different values'],
  ['recursive-ctes', 'WITH RECURSIVE team(id) AS (\n  SELECT id FROM employees WHERE manager_id = 1\n  UNION ALL\n  SELECT e.id FROM employees e JOIN team t ON e.id = t.id\n  LIMIT 50\n)\nSELECT e.name FROM employees e JOIN team t ON t.id = e.id\nORDER BY e.name;', null, null, ''],
  ['self-joins', 'SELECT e.name, m.name AS manager\nFROM employees e\nJOIN employees m ON m.id = e.manager_id\nORDER BY e.name;', 'fix', 'FROM + JOIN', '1 row is missing'],
  ['select-and-from', 'SELECT name FROM employees;', 'fix', 'SELECT', 'There should be 2'],
  ['ctes-with', 'SELECT 1', 'both', null, 'no single clause'],
];

function verify(x, r) { // the shown fix, applied line by line, must give the expected rows
  const rows = r.sql.split('\n');
  for (const f of [...r.fixes].reverse()) rows.splice(f.line - 1, f.old.split('\n').length, ...f.new.split('\n'));
  return !wrong(x, rows.join('\n'));
}
let bad = 0;
for (const [k, q, mode, clause, text] of CASES) {
  const t = Date.now(), r = explainSql(runner(ex[k]), sameRows, q, ex[k]), errs = [];
  if (!wrong(ex[k], q)) errs.push('is not wrong');
  if (mode && r.mode !== mode) errs.push(`mode ${r.mode}`);
  if (clause && r.stages[r.at]?.label !== clause) errs.push(`splits at ${r.stages[r.at]?.label}, want ${clause}`);
  if (!r.say.includes(text)) errs.push(`text should contain "${text}"`);
  if (r.mode === 'fix' && !verify(ex[k], r)) errs.push('the shown fix is wrong');
  if (errs.length) bad++;
  console.log(errs.length ? 'FAIL' : 'ok  ', k, `${Date.now() - t}ms`, r.mode, r.say, r.fixes.map((f) => `[${f.old.trim()} -> ${f.new.trim()}]`).join(' '), errs.join('; '));
}

if (process.argv.includes('--bank')) {
  const n = { starter: {}, broken: {} };
  let slow = 0;
  for (const [k, x] of Object.entries(ex)) {
    const tries = [['starter', x.starter]], tk = tokens(x.solution);
    const swap = (i, t) => tries.push(['broken', x.solution.slice(0, tk[i].s) + t + x.solution.slice(tk[i].e)]);
    tk.forEach((t, i) => {
      const s = { '=': '<>', '>': '<', '>=': '>', '<': '<=', and: 'OR', or: 'AND', desc: 'ASC', left: '', not: '', sum: 'COUNT', count: 'SUM', avg: 'SUM', max: 'MIN', min: 'MAX', dense_rank: 'RANK', lag: 'LEAD', all: '' }[t.k];
      if (s !== undefined) swap(i, s);
      if (t.k === 'where' && tk[i + 4]) tries.push(['broken', x.solution.slice(0, t.s) + x.solution.slice(tk[Math.min(tk.length - 1, i + 4)].s)]);
    });
    for (const [kind, q] of tries.filter((t) => wrong(x, t[1])).slice(0, 8)) {
      const t = Date.now();
      let r;
      try { r = explainSql(runner(x), sameRows, q, x); } catch (e) { bad++; console.log('CRASH', k, e.stack, q); continue; }
      slow = Math.max(slow, Date.now() - t);
      n[kind][r.mode] = (n[kind][r.mode] ?? 0) + 1;
      if (r.mode === 'fix' && !verify(x, r)) { bad++; console.log('BAD FIX', k, JSON.stringify(r.fixes), q); }
      if (process.argv.includes('-v')) console.log('\n##', k, kind, r.mode, r.stages[r.at]?.label, '\n  ', r.say, r.fixes.map((f) => `\n   ${f.old} -> ${f.new}`).join(''));
    }
  }
  console.log(n, `slowest ${slow}ms`);
}
console.log(bad ? `${bad} problems` : 'all good');
process.exit(bad ? 1 : 0);
