// /certificates/ (src/pages/certificates.astro): order result after Dodo, "Your certificates", and the
// picker that buys several course certificates in one payment. Prices come from certPrice.ts; the server
// works the total out again and charges that.
import { paidOn, tester, bought, remember, forget, doneCounts, checkout, status, open, type CertView } from './certShop';
import { quote, rupees, SALE_ENDS_LABEL, CERT_REGULAR } from './certPrice';

type C = { key: string; name: string; total: number };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const helpLink = (id: string) => `<a href="/help/?about=payment&id=${id}">contact us about this order</a>`; // id is checked first
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function start(root: HTMLElement) {
  const courses: C[] = JSON.parse(root.dataset.courses || '[]');
  const byKey = new Map(courses.map((c) => [c.key, c]));
  const done = doneCounts();
  const finished = (k: string) => (done[k] || 0) >= (byKey.get(k)?.total || Infinity);
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;
  tester();

  await showOrder($('cp-order'));
  await showMine($('cp-mine'), byKey, finished, done);

  const q1 = quote(1);
  root.querySelector<HTMLElement>('.cp-each')!.textContent = q1.sale ? `${rupees(q1.each)} until ${SALE_ENDS_LABEL} (then ${rupees(CERT_REGULAR)})` : rupees(q1.each);
  const cfg = await paidOn();
  if (!cfg) { root.querySelector<HTMLElement>('.cp-off')!.hidden = false; return; }
  root.querySelector<HTMLElement>('.cp-sale')!.hidden = !q1.sale;
  if (cfg.mode === 'test') $('cp-note').textContent += ' Test mode: no real money is charged.';

  // The picker: finished courses first, courses already bought left out.
  const have = bought();
  const add = new URLSearchParams(location.search).get('add');
  const list = courses.filter((c) => !have[c.key]).sort((a, b) => Number(finished(b.key)) - Number(finished(a.key)));
  $('cp-list').innerHTML = list.map((c) => {
    const left = c.total - (done[c.key] || 0);
    const state = finished(c.key) ? '<span class="cp-ok">finished ✓</span>' : `<span class="cp-left">${left} of ${c.total} chapters to go</span>`;
    const on = c.key === add || (!add && finished(c.key));
    return `<label class="cp-row"><input type="checkbox" value="${esc(c.key)}"${on ? ' checked' : ''}> <b>${esc(c.name)}</b> ${state}</label>`;
  }).join('') || '<p>You have a certificate for every course. 🎉</p>';

  const form = $<HTMLFormElement>('cp-form'), sum = $('cp-sum'), buy = $<HTMLButtonElement>('cp-buy'), name = $<HTMLInputElement>('cp-name');
  try { name.value = localStorage.getItem('pc-name') || ''; } catch {}
  const picked = () => [...form.querySelectorAll<HTMLInputElement>('.cp-row input:checked')].map((i) => i.value);
  const paint = () => {
    const ks = picked();
    if (!ks.length) { sum.textContent = ''; buy.disabled = true; buy.textContent = 'Pick a course'; return; }
    const q = quote(ks.length);
    const later = ks.filter((k) => !finished(k)).length;
    sum.innerHTML = `${ks.length} certificate${ks.length > 1 ? 's' : ''} × ${rupees(q.each)} = ${rupees(q.subtotal)}`
      + (q.pct ? `<br>Bundle discount ${q.pct}%: −${rupees(q.subtotal - q.total)}` : '')
      + `<br><b>Total ${rupees(q.total)}</b>`
      + (later ? `<br><span class="cert-tip">${later} of them unlock${later === 1 ? 's' : ''} when you finish ${later === 1 ? 'that course' : 'those courses'}.</span>` : '');
    buy.disabled = false; buy.textContent = `Pay ${rupees(q.total)}`;
  };
  form.addEventListener('change', paint); paint();
  form.hidden = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = name.value.trim(), ks = picked();
    if (!n || !ks.length) return;
    try { localStorage.setItem('pc-name', n); } catch {}
    buy.disabled = true; const label = buy.textContent; buy.textContent = 'Opening the payment page…';
    const err = await checkout(ks, n).catch(() => 'You seem to be offline. Please try again.');
    if (err) { $('cp-note').textContent = err; buy.disabled = false; buy.textContent = label; }
  });
}

/** Back from Dodo: wait for the payment confirmation, then save the certificate ids. */
async function showOrder(box: HTMLElement) {
  const url = new URL(location.href);
  const id = url.searchParams.get('order') || '';
  if (!/^OR-[A-Z2-9]{12}$/.test(id)) return;
  box.hidden = false; box.className = 'box cp-box';
  box.textContent = 'Checking your payment…';
  const q = new URLSearchParams({ id });
  const pid = url.searchParams.get('payment_id'); if (pid) q.set('payment_id', pid);
  const failed = url.searchParams.get('status') && url.searchParams.get('status') !== 'succeeded';
  for (let i = 0; i < (failed ? 1 : 10); i++) {
    const r = await fetch(`/api/cert/order?${q}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (r?.status === 'paid') {
      remember(r.certs);
      history.replaceState(null, '', location.pathname);
      box.innerHTML = `<p>🎉 <b>Payment received.</b> Thank you! Your certificate${r.certs.length > 1 ? 's are' : ' is'} below.</p>`;
      import('./confetti').then((m) => m.confetti());
      return;
    }
    if (r?.status === 'review') { box.innerHTML = `We received a payment that doesn't match this order (${id}). We'll sort it out: ${helpLink(id)}.`; return; }
    if (r?.status === 'refunded') { box.textContent = `Order ${id} was refunded, so its certificates are cancelled.`; return; }
    if (!failed) await sleep(2000);
  }
  box.innerHTML = failed
    ? 'The payment did not go through, so nothing was charged. You can try again below.'
    : `We have not received the payment confirmation yet. If you paid, refresh this page in a minute. Your order id is ${id}. Still nothing? ${helpLink(id)}.`;
  if (failed) history.replaceState(null, '', location.pathname);
}

/** "Your certificates": every bought one, opened if its course is finished. */
async function showMine(box: HTMLElement, byKey: Map<string, C>, finished: (k: string) => boolean, done: Record<string, number>) {
  const have = Object.entries(bought());
  if (!have.length) return;
  box.hidden = false;
  box.innerHTML = '<h2>Your certificates</h2>';
  for (const [course, id] of have) {
    const c = byKey.get(course);
    const row = document.createElement('div'); row.className = 'box cp-box';
    box.append(row);
    const s: CertView | null = await status(id);
    if (!s) { row.textContent = `${c?.name || course}: certificate ${id} not found.`; continue; }
    if (s.status === 'refunded') { forget(course); row.textContent = `${s.courseName}: refunded, so certificate ${id} is cancelled.`; continue; }
    if (finished(course)) {
      row.innerHTML = `<p><b>${esc(s.courseName)}</b></p>`;
      const out = document.createElement('div'); row.append(out);
      if (!(await open(out, id))) row.append('Could not open it just now. Refresh to try again.');
    } else {
      const left = (c?.total || 0) - (done[course] || 0);
      row.innerHTML = `<p><b>${esc(s.courseName)}</b>: paid ✓. Finish the last ${left} chapter${left === 1 ? '' : 's'} and your certificate appears here and on <a href="/${esc(course)}/#certificate">the course page</a>.</p>`;
    }
  }
}
