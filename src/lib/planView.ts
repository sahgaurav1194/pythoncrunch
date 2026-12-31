// Draws the /plan/ page's study plan and wires its buttons. Lazy: imported by the page only when a plan is shown.
import type { PlanData } from './plan';
import { addNeeds, build, fromHash, match, toHash, type Saved } from './planner';

const KEY = 'pc-plan';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${Math.round(m % 60)} min` : ''}` : `${Math.round(m)} min`).trim();

let data: Promise<PlanData> | null = null;
const load = () => (data ??= fetch('/plan/data.json').then((r) => r.json()));
const doneMap = (): Record<string, 1> => { try { return JSON.parse(localStorage.getItem('pc-progress') || '{}').done || {}; } catch { return {}; } };
const store = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

// After a signed-in learner's progress syncs, Base.astro calls window.pcPaint again: redraw the plan's ticks too.
const w = window as unknown as { pcPaint?: () => void };
const basePaint = w.pcPaint;
w.pcPaint = () => { basePaint?.(); if (document.getElementById('jp-bar')) paint(); };

export async function start(fromForm: boolean) {
  const out = $('jp-out');
  out.innerHTML = '<p class="jp-fine">Reading…</p>';
  let d: PlanData;
  try { d = await load(); } catch { data = null; out.innerHTML = '<p class="jp-fine">Could not load the skill list. Check your connection and try again.</p>'; return; }
  if (fromForm) {
    const text = $<HTMLTextAreaElement>('jp-text').value;
    const { picked, role } = match(text, d);
    if (!picked.length) { out.innerHTML = '<p class="jp-note">PapaCode could not spot any skills in that text. Paste the whole posting, including the requirements, and try again.</p>'; return; }
    const roleName = d.roles.find((r) => r.slug === role)?.name;
    const s: Saved = { t: $<HTMLInputElement>('jp-title').value.trim() || roleName || 'my next role', r: role, w: +$<HTMLSelectElement>('jp-weeks').value, h: +$<HTMLSelectElement>('jp-hours').value, s: picked, made: Date.now() };
    store(s);
    if (location.hash) history.replaceState(null, '', location.pathname);
    render(s, d, false);
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const shared = fromHash(location.hash);
  let mine: Saved | null = null;
  try { mine = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  if (shared) render(shared, d, true);
  else if (mine) render(mine, d, false);
  else out.innerHTML = '';
}

function render(s: Saved, d: PlanData, shared: boolean) {
  const done = doneMap();
  const plan = build(s, d, done);
  const byId = new Map(d.skills.map((x) => [x.id, x]));
  const main = s.s.filter(([, sc]) => sc >= 1).sort((a, b) => b[1] - a[1]);
  const extra = s.s.filter(([, sc]) => sc < 1);
  const role = d.roles.find((r) => r.slug === s.r);
  const chip = ([id, sc]: [string, number]) => `<button type="button" class="pill jp-chip${sc < 1 ? ' base' : ''}" data-id="${id}" title="Remove from plan">${esc(byId.get(id)?.name ?? id)} ×</button>`;
  const last = plan.weeks.length - 1;
  $('jp-out').innerHTML = `
    <div class="iq-head jp-sum" style="--card:var(--yellow-soft)">
      ${shared ? '<p class="jp-note">This is a plan someone shared with you. <button type="button" class="iq-btn" id="jp-keep">Make it my plan</button></p>' : ''}
      <h2>Your ${s.w}-week plan for ${esc(s.t)}</h2>
      <p>${plan.total} chapters, about ${s.h} hours a week. Skills from the posting, most asked first:</p>
      <p class="jp-chips">${main.map(chip).join('')}</p>
      ${extra.length ? `<p class="jp-fine">Added because they build on those: </p><p class="jp-chips">${extra.map(chip).join('')}</p>` : ''}
      <div class="pbar big"><i id="jp-bar"></i></div>
      <div class="iq-bar">
        <span class="pill" id="jp-status" role="status"></span>
        <button type="button" class="iq-btn" id="jp-share">📷 Share card</button>
        <button type="button" class="pill" id="jp-link">🔗 Copy link</button>
        <a class="pill" id="jp-email">✉️ Email it to me</a>
        <button type="button" class="pill" id="jp-ask" hidden>Ask PapaCode to double-check</button>
        <button type="button" class="pill" id="jp-new">New plan</button>
      </div>
      <p class="jp-fine" id="jp-msg" role="status"></p>
    </div>
    <ol class="path-days">${plan.weeks.map((w, i) => `
      <li class="path-day" data-keys="${w.groups.flatMap((g) => g.lessons.map((l) => l.key)).join(' ')}">
        <div class="path-day-head"><b>Week ${w.n}</b><span class="pill">${w.minutes ? hm(w.minutes) + ' of chapters' : 'review'}</span><span class="path-tick" aria-hidden="true"></span></div>
        ${w.groups.map((g) => `<h3 class="jp-skill">${esc(g.skill)}</h3><ul class="lesson-list">${g.lessons.map((l) => `<li><a href="/${l.key}/"><span class="n">${esc(l.course)}</span><span><strong>${esc(l.title)}</strong><em>${l.minutes} min</em></span></a></li>`).join('')}</ul>`).join('')}
        ${w.iq.length || w.games.length || i === last ? `<h3 class="jp-skill">Practice</h3><ul class="jp-prac">
          ${w.iq.map(([q, h]) => `<li><a href="${h}">❓ ${esc(q)}</a></li>`).join('')}
          ${w.games.map(([g, h]) => `<li><a href="${h}">🎮 Play ${esc(g)}</a></li>`).join('')}
          ${i === last ? `${role ? `<li><a href="/interview-questions/${role.iq}/">📚 All ${esc(role.name)} interview questions</a></li>` : ''}<li><a href="/interview-questions/mock/">⏱ Take a mock interview (timed)</a></li>` : ''}
        </ul>` : ''}
      </li>`).join('')}
    </ol>
    ${plan.more.length ? `<p class="jp-fine">Time left over later? Keep going: ${plan.more.map((m) => `<a href="${m.href}">${m.left} more in ${esc(m.skill)}</a>`).join(' · ')}.</p>` : ''}`;
  paint();
  ($('jp-mail') as HTMLElement).hidden = false;
  w.pcPaint?.();

  const msg = (t: string) => { $('jp-msg').textContent = t; };
  const url = () => location.origin + '/plan/' + toHash(s);
  const lines = plan.weeks.map((w) => `Week ${w.n}: ${[...new Set(w.groups.map((g) => g.skill))].join(', ') || 'review'} (${w.groups.reduce((a, g) => a + g.lessons.length, 0)} chapters)`);
  ($('jp-email') as HTMLAnchorElement).href = `mailto:?subject=${encodeURIComponent(`My PapaCode study plan: ${s.t}`)}&body=${encodeURIComponent(`My ${s.w}-week plan for ${s.t}\n\n${lines.join('\n')}\n\nOpen it (progress ticks off as you finish chapters):\n${url()}\n`)}`;

  const rebuild = (n: Saved) => { if (!shared) store(n); render(n, d, shared); };
  document.querySelectorAll<HTMLElement>('.jp-chip').forEach((b) => b.addEventListener('click', () => {
    const left = s.s.filter(([id]) => id !== b.dataset.id);
    if (left.length) rebuild({ ...s, s: left, made: Date.now() });
  }));
  $('jp-keep')?.addEventListener('click', () => { store({ ...s, made: Date.now() }); history.replaceState(null, '', location.pathname); render(s, d, false); });
  $('jp-new').addEventListener('click', () => { $('jp-text').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('jp-link').addEventListener('click', async () => { try { await navigator.clipboard.writeText(url()); msg('Link copied. Anyone who opens it sees this plan.'); } catch { prompt('Copy this link', url()); } });
  $('jp-share').addEventListener('click', async () => {
    msg('Drawing your card…');
    try { msg(await (await import('./planCard')).sharePlan(s, plan, main.map(([id]) => byId.get(id)?.name ?? id), url())); } catch { msg('Could not make the image on this browser.'); }
  });
  const text = $<HTMLTextAreaElement>('jp-text').value.trim();
  const ask = $('jp-ask');
  ask.hidden = shared || text.length < 80;
  ask.addEventListener('click', async () => {
    ask.setAttribute('disabled', ''); msg('PapaCode is reading the posting…');
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'skills', posting: text.slice(0, 4000), ids: d.skills.map((x) => `${x.id}: ${x.name}`).join('\n') }) });
      const j = await r.json();
      if (!r.ok) { msg(j.error || 'PapaCode could not answer just now.'); return; }
      const have = new Map(s.s), added: string[] = [];
      for (const id of String(j.reply).toLowerCase().match(/[a-z][a-z0-9-]*/g) ?? []) if (byId.has(id) && !(have.get(id)! >= 1)) { have.set(id, 1); added.push(byId.get(id)!.name); }
      if (!added.length) { msg('PapaCode checked and found nothing new. Your plan already covers the posting.'); return; }
      addNeeds(have, d);
      rebuild({ ...s, s: [...have], made: Date.now() });
      $('jp-msg').textContent = `PapaCode added: ${added.join(', ')}.`;
    } catch { msg('PapaCode could not answer just now. Try again later.'); } finally { ask.removeAttribute('disabled'); }
  });
}

/** Ticks and the progress bar, from 'pc-progress'. */
function paint() {
  const done = doneMap();
  let all = 0, got = 0;
  document.querySelectorAll<HTMLElement>('#jp-out .path-day').forEach((w) => {
    const ks = w.dataset.keys!.split(' ').filter(Boolean), k = ks.filter((x) => done[x]).length;
    all += ks.length; got += k;
    w.classList.toggle('done', ks.length > 0 && k === ks.length);
    w.querySelector('.path-tick')!.textContent = ks.length && k === ks.length ? '✓ done' : k ? `${k}/${ks.length}` : '';
  });
  $('jp-bar').style.width = `${all ? (got / all) * 100 : 0}%`;
  $('jp-status').textContent = `${got} of ${all} chapters done`;
}
