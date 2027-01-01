// Runs the Worker locally and checks refunds (signed Dodo webhooks), saved support messages, reviews and key-step counts.
// Usage: npm run build, then node scripts/test_support.mjs
import { spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const PORT = 8798, B = `http://localhost:${PORT}`, KEY = 'test-key-' + randomBytes(12).toString('hex');
const secret = randomBytes(24).toString('base64');
const dir = mkdtempSync(join(tmpdir(), 'pc-support-'));
const vars = { SUPPORT_FAKE: 1, DODO_FAKE: 1, DODO_WEBHOOK_SECRET: 'whsec_' + secret, SUPPORT_READ_KEY: KEY, SUPPORT_TO: 'owner@example.com' };
const w = spawn('npx', ['wrangler', 'dev', '--local', '--port', PORT, '--persist-to', dir, ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { detached: true });
let log = ''; w.stdout.on('data', (d) => (log += d)); w.stderr.on('data', (d) => (log += d));

const post = (p, body, headers = {}) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const get = async (p, headers) => { const r = await fetch(B + p, { headers }); return { code: r.status, ...(await r.json()) }; };
async function hook(type, data) {
  const body = JSON.stringify({ type, data }), id = 'msg_' + randomBytes(6).toString('hex'), ts = String(Math.floor(Date.now() / 1000));
  const sig = createHmac('sha256', Buffer.from(secret, 'base64')).update(`${id}.${ts}.${body}`).digest('base64');
  const r = await fetch(B + '/api/dodo/webhook', { method: 'POST', headers: { 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': 'v1,' + sig }, body });
  assert.equal(r.status, 200);
}
let n = 0;
async function buy(courses) {
  const r = await post('/api/cert/checkout', { courses, name: 'Test Er' });
  const { order, total } = await r.json(); const pay = `pay_${++n}`;
  await hook('payment.succeeded', { payment_id: pay, status: 'succeeded', total_amount: total * 100, currency: 'INR', metadata: { order_id: order } });
  const o = await get(`/api/cert/order?id=${order}`); assert.equal(o.status, 'paid');
  return { order, pay, paise: total * 100, ids: o.certs.map((c) => c.id) };
}
const refund = (pay, amount, id = `ref_${++n}`) => hook('refund.succeeded', { refund_id: id, payment_id: pay, status: 'succeeded', is_partial: amount !== undefined, amount: amount ?? 1, currency: 'INR' });
const state = async (id) => (await get(`/api/cert/status?id=${id}`)).status;
const claim = async (id) => (await post('/api/cert/claim', { id })).status;

try {
  for (let i = 0; ; i++) { try { await fetch(B + '/api/cert/config'); break; } catch { if (i > 80) throw new Error('wrangler did not start\n' + log.slice(-2000)); await new Promise((r) => setTimeout(r, 500)); } }

  // Full refund cancels everything, even an issued certificate, and a repeated payment webhook doesn't bring it back.
  let o = await buy(['python', 'sql']);
  assert.equal(await claim(o.ids[0]), 200);
  await refund(o.pay);
  assert.deepEqual([await state(o.ids[0]), await state(o.ids[1])], ['refunded', 'refunded']);
  await hook('payment.succeeded', { payment_id: o.pay, status: 'succeeded', total_amount: o.paise, currency: 'INR', metadata: { order_id: o.order } });
  assert.equal(await claim(o.ids[1]), 404);
  assert.equal((await get(`/api/cert/order?id=${o.order}`)).status, 'refunded');
  assert.equal((await get(`/api/cert/status?id=${o.ids[0]}`)).name, undefined);

  // Partial refund for the certificate that isn't issued: only that one is cancelled. The webhook may repeat.
  o = await buy(['python', 'sql']);
  await claim(o.ids[0]);
  await refund(o.pay, Math.round(o.paise / 4), 'ref_a'); await refund(o.pay, Math.round(o.paise / 4), 'ref_a');
  assert.equal(await state(o.ids[1]), 'paid', 'a quarter refunded (sent twice) must cancel nothing');
  await refund(o.pay, Math.round(o.paise / 4), 'ref_b');
  assert.deepEqual([await state(o.ids[0]), await state(o.ids[1])], ['paid', 'refunded']);

  // Paid twice: refunding either payment keeps the certificate, refunding both cancels it.
  o = await buy(['pandas']);
  await hook('payment.succeeded', { payment_id: 'pay_second', status: 'succeeded', total_amount: o.paise, currency: 'INR', metadata: { order_id: o.order } });
  await refund(o.pay); assert.equal(await state(o.ids[0]), 'paid');
  await refund('pay_second'); assert.equal(await state(o.ids[0]), 'refunded');
  await refund('pay_nobody_knows');

  // Support messages: saved from the form and from email, readable only with the key.
  assert.equal((await post('/api/support', { kind: 'payment', message: 'Refund please', email: 'a@example.com', ref: o.ids[0] })).status, 200);
  const raw = 'From: Asha <asha@example.com>\r\nTo: support@papacode.dev\r\nSubject: Certificate\r\nMessage-ID: <1@example.com>\r\nContent-Type: text/html\r\n\r\n<p>Hello &amp; thanks</p><p>Where is it?</p>';
  for (let i = 0; i < 2; i++) {
    const r = await fetch(B + '/cdn-cgi/handler/email?from=asha@example.com&to=support@papacode.dev', { method: 'POST', body: raw });
    assert.equal(r.status, 200, await r.text());
  }
  assert.match(log, /owner@example\.com/, 'the email is forwarded');
  const auth = { authorization: 'Bearer ' + KEY };
  assert.equal((await get('/api/support/inbox')).code, 401);
  assert.equal((await get('/api/support/inbox', { authorization: 'Bearer wrong' })).code, 401);
  let { messages } = await get('/api/support/inbox', auth);
  assert.equal(messages.length, 2, 'a retried email is saved once');
  assert.deepEqual([messages[0].via, messages[0].email, messages[0].text], ['email', 'asha@example.com', 'Hello & thanks\nWhere is it?']);
  assert.match(messages[1].ref, /refunded/);
  await post('/api/support/inbox', { id: messages[0].id, status: 'done' }, auth);
  await post('/api/support/inbox', { id: messages[1].id, delete: true }, auth);
  assert.equal((await get('/api/support/inbox', auth)).messages.length, 0);
  ({ messages } = await get('/api/support/inbox?status=all', auth));
  assert.equal(messages.length, 1);

  // Reviews need the name and the permission; both reach the saved copy.
  const review = { kind: 'review', message: 'The memory pictures finally made lists click for me.', name: 'Asha', role: 'Student' };
  assert.equal((await post('/api/support', review)).status, 400);
  assert.equal((await post('/api/support', { ...review, publish: true })).status, 200);
  assert.match((await get('/api/support/inbox', auth)).messages[0].text, /Show as: Asha, Student\nMay be published: yes/);

  // Key-step counts: only known courses, only the owner reads them.
  const before = (await get('/api/count', auth)).totals;
  for (const b of [{ e: 'start', c: 'sql', first: true }, { e: 'start', c: 'sql' }, { e: 'finish', c: 'sql', first: true }]) assert.equal((await post('/api/count', b)).status, 200);
  for (const b of [{ e: 'start', c: 'nope' }, { e: 'checkout', c: 'sql' }, null]) assert.equal((await post('/api/count', b)).status, 400);
  assert.equal((await post('/api/count', { e: 'start', c: 'sql' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await get('/api/count')).code, 401);
  const { totals: t, courses } = await get('/api/count?days=7', auth);
  assert.deepEqual([t.firstStart, t.start, t.firstFinish, t.finish], [1, 2, 1, 1]);
  assert.deepEqual(courses, { start: { sql: 2 }, finish: { sql: 1 } });
  assert.ok(before.checkout >= 3, 'each checkout is counted');
  console.log('support, refunds, reviews and counts: ok');
} catch (e) { console.error(e, log.slice(-1500)); process.exitCode = 1; } finally {
  try { process.kill(-w.pid); } catch {}
  setTimeout(() => { rmSync(dir, { recursive: true, force: true }); process.exit(); }, 500);
}
