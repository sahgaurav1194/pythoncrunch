// Resume vs job checker (/resume-check/). Lazy: imported by the page only when the learner presses "Check".
// Both texts stay in the browser: skills are matched with the same whole-word terms as /plan/ (src/lib/skills.ts).
// Only the posting (never the resume) is sent to Ask PapaCode, and only when the learner presses that button.
import type { PlanData, PlanSkill } from './plan';
import { addNeeds, hits, match, norm, type Saved } from './planner';

type Status = 'yes' | 'part' | 'no';
interface Row { s: PlanSkill; w: number; st: Status; words: string[]; via: string[] }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let data: Promise<PlanData> | null = null;
const load = () => (data ??= fetch('/plan/data.json').then((r) => { if (!r.ok) throw new Error(); return r.json(); }));
const doneMap = (): Record<string, 1> => { try { return JSON.parse(localStorage.getItem('pc-progress') || '{}').done || {}; } catch { return {}; } };

/** Skills the posting asks for (direct hits), each marked as on the resume, implied by it, or missing. */
export function compare(resume: string, posting: string, d: PlanData, extra: string[] = []) {
  const byId = new Map(d.skills.map((s) => [s.id, s]));
  const pt = norm(posting), rt = norm(resume);
  const { picked, role } = match(posting, d);
  const want = new Map(picked.filter(([, sc]) => sc >= 1));
  for (const id of extra) if (byId.has(id) && !want.has(id)) want.set(id, 1);
  const have = new Map<string, number>();
  for (const s of d.skills) { const n = s.terms.reduce((a, t) => a + hits(rt, t), 0); if (n) have.set(s.id, n); }
  const implied = new Map(have);
  addNeeds(implied, d);
  const rows: Row[] = [...want].map(([id, w]) => {
    const s = byId.get(id)!;
    const st: Status = have.has(id) ? 'yes' : implied.has(id) ? 'part' : 'no';
    return { s, w, st, words: s.terms.filter((t) => hits(pt, t)).slice(0, 5), via: st === 'part' ? [...have.keys()].filter((h) => byId.get(h)!.needs.includes(id)).map((h) => byId.get(h)!.name) : [] };
  }).sort((a, b) => b.w - a.w || a.s.level - b.s.level);
  const W = rows.reduce((a, r) => a + r.w, 0) || 1;
  const score = Math.round((rows.reduce((a, r) => a + r.w * (r.st === 'yes' ? 1 : r.st === 'part' ? 0.5 : 0), 0) / W) * 100);
  const bonus = [...have.keys()].filter((id) => !want.has(id)).map((id) => byId.get(id)!.name);
  return { rows, score, role, bonus, resumeWords: rt.trim().split(' ').length };
}

let extraIds: string[] = [];

export async function run(resume: string, posting: string) {
  const out = $('rc-out');
  out.innerHTML = '<p class="jp-fine">Reading…</p>';
  let d: PlanData;
  try { d = await load(); } catch { data = null; out.innerHTML = '<p class="jp-note">Could not load the skill list. Check your connection and try again.</p>'; return; }
  extraIds = [];
  render(resume, posting, d);
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function render(resume: string, posting: string, d: PlanData) {
  const out = $('rc-out');
  const r = compare(resume, posting, d, extraIds);
  if (!r.rows.length) { out.innerHTML = '<p class="jp-note">PapaCode could not spot any skills in the job posting. Paste the whole posting, including the requirements, and try again.</p>'; return; }
  const done = doneMap();
  const yes = r.rows.filter((x) => x.st === 'yes'), part = r.rows.filter((x) => x.st === 'part'), no = r.rows.filter((x) => x.st === 'no');
  const roleName = d.roles.find((x) => x.slug === r.role)?.name;
  const verdict = r.score >= 80 ? 'Strong match' : r.score >= 55 ? 'Good start, a few gaps' : r.score >= 30 ? 'Some real gaps' : 'Big gaps for this posting';
  const words = (x: Row) => x.words.length ? `<span class="rc-words">The posting says: ${x.words.map((w) => `<code>${esc(w)}</code>`).join(' ')}</span>` : '';
  const lessons = (x: Row, n: number) => {
    const ls = x.s.lessons.map((i) => d.lessons[i]);
    const mins = ls.reduce((a, l) => a + (done[l.key] ? 0 : l.minutes), 0);
    return `<ul class="rc-les">${ls.slice(0, n).map((l) => `<li class="${done[l.key] ? 'done' : ''}"><a href="/${l.key}/">${done[l.key] ? '✓' : '▶'} ${esc(l.title)} <em>${esc(l.course)} · ${l.minutes} min</em></a></li>`).join('')}</ul>
      ${ls.length > n ? `<p class="rc-more">${ls.length} chapters in all, about ${Math.max(1, Math.round(mins / 60))} h left · <a href="/${ls[0].key.split('/')[0]}/">Open the course →</a></p>` : ''}`;
  };
  const iq = (x: Row, n: number) => x.s.iq.slice(0, n).map(([q, h]) => `<li><a href="${h}">❓ ${esc(q)}</a></li>`).join('');
  out.innerHTML = `
    <div class="rc-sum">
      <div class="rc-ring" style="--p:${r.score}" role="img" aria-label="Match score ${r.score} percent"><b>${r.score}%</b><span>match</span></div>
      <div>
        <h2>${verdict}</h2>
        <p>${roleName ? `This looks like a <b>${esc(roleName)}</b> posting. ` : ''}It asks for ${r.rows.length} skills PapaCode can teach. Most asked first below.</p>
        <p class="rc-counts"><span class="pill rc-yes">✅ ${yes.length} on your resume</span>${part.length ? `<span class="pill rc-part">🟡 ${part.length} implied</span>` : ''}<span class="pill rc-no">❌ ${no.length} missing</span></p>
        <div class="iq-bar">
          ${no.length + part.length ? '<button type="button" class="iq-btn" id="rc-plan">📋 Make a study plan for the gaps</button>' : ''}
          <button type="button" class="pill" id="rc-ask">Ask PapaCode to double-check the posting</button>
        </div>
        <p class="jp-fine" id="rc-msg" role="status">${r.resumeWords < 25 ? 'Your resume text looks very short. If it is a scanned PDF, paste the text instead.' : ''}</p>
      </div>
    </div>
    ${no.length ? `<h2 class="rc-h">❌ Missing from your resume <small>learn these first</small></h2>
    <ul class="rc-grid">${no.map((x) => `<li class="rc-card no"><h3>${esc(x.s.name)}</h3>${words(x)}${lessons(x, 3)}</li>`).join('')}</ul>` : ''}
    ${part.length ? `<h2 class="rc-h">🟡 Implied, but not named <small>say it in the posting's words</small></h2>
    <ul class="rc-grid">${part.map((x) => `<li class="rc-card part"><h3>${esc(x.s.name)}</h3><p>You list ${esc(x.via.join(', '))}, which builds on it. If you have used it, write it on your resume in the posting's own words.</p>${words(x)}</li>`).join('')}</ul>` : ''}
    ${yes.length ? `<h2 class="rc-h">✅ Already on your resume <small>expect questions on these</small></h2>
    <ul class="rc-grid">${yes.map((x) => `<li class="rc-card yes"><h3>${esc(x.s.name)}</h3>${words(x)}${x.s.iq.length ? `<ul class="jp-prac">${iq(x, 2)}</ul>` : ''}</li>`).join('')}</ul>` : ''}
    ${r.bonus.length ? `<p class="jp-fine"><b>Also on your resume:</b> ${r.bonus.map(esc).join(' · ')}. Good to have, though this posting does not ask for them.</p>` : ''}
    <p class="jp-fine">PapaCode matches skills by their usual names, so a skill written in other words may show as missing. Use the exact words from the posting where they are true for you: recruiters and screening software look for them.</p>`;

  const msg = (t: string) => { $('rc-msg').textContent = t; };
  $('rc-plan')?.addEventListener('click', () => {
    const score = new Map<string, number>([...no, ...part].map((x) => [x.s.id, Math.min(6, x.w)]));
    addNeeds(score, d);
    for (const x of yes) score.delete(x.s.id); // skills already on the resume stay out of the plan
    const s: Saved = { t: roleName ?? 'my next role', r: r.role, w: 4, h: 4, s: [...score], made: Date.now() };
    let old = null;
    try { old = localStorage.getItem('pc-plan'); } catch {}
    if (old && !confirm('Replace your current study plan with one for these gaps?')) return;
    try { localStorage.setItem('pc-plan', JSON.stringify(s)); } catch {}
    location.href = '/plan/#jp-out';
  });
  const ask = $('rc-ask');
  ask.addEventListener('click', async () => {
    ask.setAttribute('disabled', ''); msg('PapaCode is reading the posting (only the posting is sent, never your resume)…');
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'skills', posting: posting.slice(0, 4000), ids: d.skills.map((x) => `${x.id}: ${x.name}`).join('\n') }) });
      const j = await res.json();
      if (!res.ok) { msg(j.error || 'PapaCode could not answer just now.'); return; }
      const ids = new Set(d.skills.map((x) => x.id)), have = new Set(r.rows.map((x) => x.s.id));
      const added = [...new Set(String(j.reply).toLowerCase().match(/[a-z][a-z0-9-]*/g) ?? [])].filter((id) => ids.has(id) && !have.has(id));
      if (!added.length) { msg('PapaCode checked the posting and found nothing new.'); return; }
      extraIds.push(...added);
      render(resume, posting, d);
      msg(`PapaCode added from the posting: ${added.map((id) => d.skills.find((x) => x.id === id)!.name).join(', ')}.`);
    } catch { msg('PapaCode could not answer just now. Try again later.'); } finally { ask.removeAttribute('disabled'); }
  });
}
