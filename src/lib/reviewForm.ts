// The "Write a review" form on /reviews/. Goes to the owner like any help message (worker/support.ts, kind "review");
// nothing is published by itself.
import css from './support.css?inline';
import { SUPPORT_EMAIL } from '../site';

export function mountReview(box: HTMLElement) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const form = document.createElement('form');
  form.className = 'sup-form';
  form.innerHTML = `
    <label>Your review<textarea name="message" rows="5" minlength="20" maxlength="600" required placeholder="What were you learning, and what changed for you?"></textarea></label>
    <label>Name to show<input name="name" maxlength="60" required autocomplete="name" placeholder="Your name, or your first name only"></label>
    <label><span>What you do <i>(optional)</i></span><input name="role" maxlength="80" placeholder="For example: final-year student, Pune"></label>
    <label><span>Your email <i>(optional, never shown)</i></span><input name="email" type="email" maxlength="200" autocomplete="email" placeholder="you@example.com"></label>
    <label class="sup-tick"><input type="checkbox" name="publish" required><span>PapaCode may publish this review with the name and details above.</span></label>
    <label class="sup-hp" aria-hidden="true">Leave this empty<input name="site" tabindex="-1" autocomplete="off"></label>
    <button type="submit">Send review</button>
    <p class="sup-msg" role="status" aria-live="polite"></p>
    <p class="sup-small">A person reads every review before it appears. We may shorten it, but never change what it means. To take it down later, write to ${SUPPORT_EMAIL}.</p>`;
  const f = form.elements as unknown as Record<'message' | 'name' | 'role' | 'email' | 'publish' | 'site', HTMLInputElement>;
  const msg = form.querySelector<HTMLElement>('.sup-msg')!, btn = form.querySelector('button')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'Sending…'; msg.textContent = '';
    let err = '';
    try {
      const r = await fetch('/api/support', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        kind: 'review', message: f.message.value, name: f.name.value.trim(), role: f.role.value.trim(), email: f.email.value.trim(), publish: f.publish.checked, site: f.site.value, page: '/reviews/' }) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.ok) err = out.error || `That didn't work. Please email ${SUPPORT_EMAIL} instead.`;
    } catch { err = 'You seem to be offline. Your review is still here: connect and press Send again.'; }
    if (err) { msg.textContent = err; btn.disabled = false; btn.textContent = 'Send review'; return; }
    const ok = Object.assign(document.createElement('p'), { className: 'sup-ok', tabIndex: -1, textContent: '✅ Sent. Thank you! We read every review.' });
    ok.setAttribute('role', 'status');
    form.replaceWith(ok); ok.focus();
    try { localStorage.setItem('pc-reviewed', '1'); } catch {}
  });
  box.append(form);
}
