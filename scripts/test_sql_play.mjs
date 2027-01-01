// Checks the SQL playground engine (src/lib/sqlPlay.ts) and every example in src/lib/sqlSets.ts.
//   node scripts/test_sql_play.mjs
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import initSqlJs from 'sql.js';
import { describe, runScript, MAX_ROWS } from '../src/lib/sqlPlay.ts';
import { SQL_SETS } from '../src/lib/sqlSets.ts';

const S = await initSqlJs();
const open = (key) => { const db = new S.Database(); db.run('PRAGMA foreign_keys = ON;' + SQL_SETS.find((s) => s.key === key).setup); return db; };

for (const s of SQL_SETS) for (const [name, sql] of s.examples) {
  const r = runScript(open(s.key), sql);
  assert(!r.error && r.results.at(-1)?.rows?.length, `${s.key}: ${name}: ${r.error ?? 'no rows'}`);
}
assert(!readdirSync('content/sql').includes('playground.json'), 'the slug "playground" belongs to the playground page');

const db = open('company');
assert.deepEqual(describe(db).map((t) => [t.name, t.count]), [['departments', 5], ['employees', 14]]);
// several statements, notes, and changes that carry over to the next run
let r = runScript(db, "-- add a team\nINSERT INTO departments VALUES (6,'Design','Pune'),(7,'HR','Pune');\n/* none */ UPDATE departments SET city = 'x' WHERE id = 99; CREATE TABLE t (a, b TEXT); SELECT * FROM t;");
assert.deepEqual(r.results, [{ note: 'INSERT: 2 rows changed' }, { note: 'UPDATE: 0 rows changed' }, { note: 'CREATE: done' }, { cols: ['a', 'b'], rows: [], total: 0 }]);
assert.equal(r.tables.find((t) => t.name === 'departments').count, 7);
r = runScript(db, 'SELECT COUNT(*) AS n FROM departments');
assert.deepEqual(r.results, [{ cols: ['n'], rows: [[7]], total: 1 }]);
// only the first rows are kept, all are counted
r = runScript(db, 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000) SELECT i FROM n');
assert.equal(r.results[0].rows.length, MAX_ROWS); assert.equal(r.results[0].total, 1000);
// results before a mistake stay, and the tips fit
r = runScript(db, 'SELECT 1; SELECT * FROM employe;');
assert.equal(r.results.length, 1); assert.match(r.error, /no such table/); assert.match(r.tip, /employees/);
assert.match(runScript(db, 'DESCRIBE employees;').tip, /MySQL/);
assert.match(runScript(db, 'SELECT TOP 5 * FROM employees;').tip, /LIMIT/);
assert.equal(runScript(db, 'SELECT name FROM employees ORDER BY name DESC DESC').tip, undefined);
assert.match(runScript(db, 'DELETE FROM departments WHERE id = 1').tip, /points at/);
// an error half way through a result must not leave the table locked
assert.match(runScript(db, "SELECT json(name) FROM (SELECT '1' AS name FROM t UNION ALL SELECT name FROM employees)").error, /JSON/);
assert.equal(runScript(db, 'DROP TABLE t; DROP TABLE employees;').error, undefined);
// views, odd names, blobs, empty and comment-only scripts
r = runScript(db, 'CREATE VIEW v AS SELECT name FROM departments; CREATE TABLE "my ""odd"" one" (x); SELECT x\'0102\' AS b;');
assert.equal(r.tables.find((t) => t.name === 'v').view, true); assert(r.tables.some((t) => t.name === 'my "odd" one'));
assert.deepEqual(r.results.at(-1).rows, [['(2 bytes)']]);
assert.deepEqual(runScript(db, ' -- nothing\n').results, []);
r = runScript(db, 'DROP TABLE departments');
assert.equal(r.error, undefined); assert.equal(r.tables.length, 2); // the broken view is still listed
console.log('SQL playground: all checks passed');
