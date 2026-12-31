// The contact form: on /help/ and in the "Report a problem" sheet on lessons. Posts to worker/support.ts, which
// emails it. Loaded only on /help/ or when "Report a problem" is tapped.
import css from './support.css?inline';
import { SUPPORT_EMAIL } from '../site';

const KINDS: [string, string][] = [['payment', 'A payment or certificate'], ['lesson', 'A mistake in a chapter'], ['bug', 'Something isn\'t working'], ['idea', 'An idea or feedback'], ['other', 'Something else']];
type Where = { page: string; step: string; level: string };
type Opts = { kind?: string; ref?: string; where?: Where; lesson?: boolean };

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };

function addStyles() {
  if (document.getElementById('sup-css')) return;
  const s = document.createElement('style');
  s.id = 'sup-css'; s.textContent = css;
  document.head.append(s);
}

/** The lesson step on screen, read from the player. */
function here(): Where {
  const b = document.querySelector('.player .steps [aria-current=step]');
  const n = b?.querySelector('.num')?.textContent || '';
  const level = document.querySelector('.player .mode [aria-pressed=true]')?.textContent?.trim() || '';
  return { page: location.pathname, step: b ? `${n}. ${(b.textContent || '').slice(n.length).trim()}` : '', level };
}

export function mountForm(box: HTMLElement, o: Opts = {}) {
  addStyles();
  const form = document.createElement('form');
  form.className = 'sup-form';
  form.innerHTML = `
    <label class="sup-kind">What is it about?<select name="kind">${KINDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    <label>${o.lesson ? 'What is wrong or unclear?' : 'Your message'}<textarea name="message" rows="5" maxlength="3000" required></textarea></label>
    <label class="sup-ref">Order or certificate id, if you have it<input name="ref" maxlength="40" placeholder="OR-… or PC-…" autocomplete="off" spellcheck="false"></label>
    <label><span>Your email <i></i></span><input name="email" type="email" maxlength="200" autocomplete="email" placeholder="you@example.com"></label>
    <label class="sup-hp" aria-hidden="true">Leave this empty<input name="site" tabindex="-1" autocomplete="off"></label>
    <button type="submit">Send</button>
    <p class="sup-msg" role="status" aria-live="polite"></p>
    <p class="sup-small"></p>`;
  const f = form.elements as unknown as Record<'kind' | 'message' | 'ref' | 'email' | 'site', HTMLInputElement>;
  const msg = form.querySelector<HTMLElement>('.sup-msg')!, btn = form.querySelector('button')!;
  f.kind.value = KINDS.some(([v]) => v === o.kind) ? o.kind! : o.lesson ? 'lesson' : 'other';
  form.querySelector<HTMLElement>('.sup-kind')!.hidden = !!o.lesson;
  if (o.ref) f.ref.value = o.ref;
  else try { const ids = Object.values(JSON.parse(get('pc-certs') || '{}')); if (ids.length === 1) f.ref.value = String(ids[0]); } catch {}
  try { f.email.value = JSON.parse(get('pc-user') || 'null')?.email || ''; } catch {}
  form.querySelector('.sup-small')!.textContent = o.where?.step
    ? `We also send the chapter, the step you are on (${o.where.step}) and your browser version.` : 'We also send your browser version, to help us find problems.';
  const paint = () => {
    const pay = f.kind.value === 'payment';
    form.querySelector<HTMLElement>('.sup-ref')!.hidden = !pay;
    f.email.required = pay;
    form.querySelector('i')!.textContent = pay ? '' : '(optional, only if you want a reply)';
  };
  f.kind.addEventListener('change', paint); paint();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'Sending…'; msg.textContent = '';
    const body = { kind: f.kind.value, message: f.message.value, email: f.email.value.trim(), ref: f.kind.value === 'payment' ? f.ref.value.trim() : '', site: f.site.value, ...o.where };
    let err = '';
    try {
      const r = await fetch('/api/support', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.ok) err = out.error || `That didn't work. Please email ${SUPPORT_EMAIL} instead.`;
    } catch { err = 'You seem to be offline. Your message is still here: connect and press Send again.'; }
    if (err) { msg.textContent = err; btn.disabled = false; btn.textContent = 'Send'; return; }
    const ok = document.createElement('p');
    ok.className = 'sup-ok'; ok.tabIndex = -1; ok.setAttribute('role', 'status');
    ok.textContent = '✅ Sent. Thank you! ' + (body.email ? `We'll reply to ${body.email}.` : o.lesson ? 'We\'ll check this chapter.' : 'We read every message.');
    form.replaceWith(ok); ok.focus();
  });
  box.append(form);
  return f;
}

export function openReport(from: HTMLElement) {
  addStyles();
  const sheet = document.createElement('div');
  sheet.className = 'sup-sheet';
  sheet.innerHTML = `<div class="sup-card" role="dialog" aria-modal="true" aria-labelledby="sup-t">
    <button type="button" class="sup-x" aria-label="Close">×</button><h2 id="sup-t">Report a problem</h2></div>`;
  const card = sheet.firstElementChild as HTMLElement;
  const f = mountForm(card, { lesson: true, where: here() });
  const close = () => { sheet.remove(); removeEventListener('keydown', onKey, true); from.focus(); };
  // Capture phase: the lesson player listens for arrows, space and Esc on window.
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
    if (e.key !== 'Tab') return;
    const all = [...card.querySelectorAll<HTMLElement>('button, textarea, input:not([tabindex="-1"])')].filter((x) => x.offsetParent);
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); all[all.length - 1].focus(); }
    else if (!e.shiftKey && i === all.length - 1) { e.preventDefault(); all[0].focus(); }
  };
  addEventListener('keydown', onKey, true);
  sheet.addEventListener('mousedown', (e) => { if (e.target === sheet && !f.message.value) close(); });
  sheet.querySelector<HTMLButtonElement>('.sup-x')!.onclick = close;
  document.body.append(sheet);
  f.message.focus();
}
