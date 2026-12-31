// "AI mock interview": the AI mock interview on /interview-questions/mock/ (loaded only when it starts).
// The AI asks open questions from the role's bank (/mock/<role>.json), you answer by typing or by voice
// (browser speech recognition where it exists), the AI grades each answer through /api/ask (mode 'interview',
// free Workers AI, same daily allowance as the chat: one per answer) and asks one follow-up per question.
// Questions can be read aloud with the browser's own speech synthesis (free, no download).
// Best score per role goes in localStorage 'pc-mock' as 'ai-<role>' (synced like the timed mock).
import { store, cheer } from './mcq';

type Q = { t: string; h: string; l: string; a: string };
type Turn = { q: string; follow: boolean; href: string; answer: string; score: number | null; feedback: string };
type Rec = { start(): void; stop(): void; abort(): void; continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function parse(reply: string): { score: number | null; feedback: string; follow: string } {
  const line = (k: string) => reply.match(new RegExp(`^\\W*${k}\\W*:\\s*(.+)$`, 'im'))?.[1].trim() ?? '';
  const n = parseInt(line('SCORE'), 10);
  const follow = line('FOLLOW-?UP').replace(/^"|"$/g, '');
  return {
    score: Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : null,
    feedback: line('FEEDBACK') || reply.replace(/^\W*(SCORE|FOLLOW-?UP)\W*:.*$/gim, '').trim().slice(0, 400),
    follow: /^(none|n\/a|-)?\.?$/i.test(follow) ? '' : follow.slice(0, 300),
  };
}

export async function start(box: HTMLElement, role: string, roleName: string, n: number, speak: boolean) {
  box.hidden = false;
  box.innerHTML = '<p class="aim-note">Picking questions…</p>';
  const pool: Q[] = await (await fetch(`/mock/${role}.json`)).json();
  for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
  const qs = pool.slice(0, n);
  const turns: Turn[] = [];
  const SR = (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }).SpeechRecognition
    || (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;
  let qi = 0, cur: Turn, rec: Rec | null = null, done = false;

  box.innerHTML = `
    <div class="iq-bar"><span class="pill" data-pos></span><span class="pill" data-left hidden></span><button type="button" class="pill iq-btn" data-end>End interview</button></div>
    <div class="aim-chat" data-chat aria-live="polite"></div>
    <form class="aim-form" data-form>
      <label class="sr" for="aim-ans">Your answer</label>
      <textarea id="aim-ans" rows="5" maxlength="1500" placeholder="Answer as you would in the interview. Explain your thinking."></textarea>
      <div class="aim-row">
        ${SR ? '<button type="button" class="iq-btn aim-mic" data-mic aria-pressed="false">🎤 Speak</button>' : '<span class="aim-note">Voice answers need Chrome, Edge or Safari. You can type.</span>'}
        <button type="button" class="pill" data-skip>Skip</button>
        <button type="submit" class="iq-btn" data-send>Send answer →</button>
      </div>
    </form>`;
  const $ = <T extends HTMLElement>(s: string) => box.querySelector<T>(`[data-${s}]`)!;
  const chat = $('chat'), form = $<HTMLFormElement>('form'), ta = box.querySelector('textarea')!, send = $<HTMLButtonElement>('send');

  const say = (text: string) => {
    if (!speak || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plain(text));
    const v = speechSynthesis.getVoices().find((x) => x.lang === 'en-IN') || speechSynthesis.getVoices().find((x) => x.lang.startsWith('en'));
    if (v) u.voice = v;
    u.rate = 1;
    speechSynthesis.speak(u);
  };
  const bubble = (who: 'papa' | 'you', html: string, extra = '') => {
    const p = document.createElement('div');
    p.className = `aim-msg ${who}${extra}`;
    p.innerHTML = html;
    chat.append(p);
    p.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return p;
  };
  const ask = (q: string, follow: boolean, href: string) => {
    cur = { q, follow, href, answer: '', score: null, feedback: '' };
    $('pos').textContent = `Question ${qi + 1} of ${qs.length}${follow ? ' · follow-up' : ''}`;
    bubble('papa', `${follow ? '<b>Follow-up:</b> ' : ''}${follow ? esc(q) : q}`);
    say(q);
    ta.value = ''; ta.focus({ preventScroll: true });
  };
  const nextMain = () => {
    if (qi >= qs.length) return finish();
    ask(qs[qi].t, false, qs[qi].h);
  };
  const stopMic = () => { rec?.stop(); };

  if (SR) {
    const mic = $<HTMLButtonElement>('mic');
    mic.addEventListener('click', () => {
      if (rec) return stopMic();
      speechSynthesis?.cancel();
      const r = new SR(); rec = r;
      r.continuous = true; r.interimResults = true; r.lang = navigator.language.startsWith('en') ? navigator.language : 'en-IN';
      const base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
      let finals = '';
      r.onresult = (e) => {
        let interim = '';
        for (let k = e.resultIndex; k < e.results.length; k++) {
          const res = e.results[k];
          if (res.isFinal) finals += res[0].transcript + ' '; else interim += res[0].transcript;
        }
        ta.value = (base + finals + interim).slice(0, 1500);
      };
      r.onerror = (e) => { if (e.error === 'not-allowed') bubble('papa', 'I can\'t hear you: the microphone is blocked. Allow it in the address bar, or type your answer.', ' warn'); };
      r.onend = () => { rec = null; mic.setAttribute('aria-pressed', 'false'); mic.textContent = '🎤 Speak'; };
      r.start();
      mic.setAttribute('aria-pressed', 'true'); mic.textContent = '⏹ Stop';
    });
  }

  const grade = async (answer: string) => {
    const q = cur.follow ? turns[turns.length - 1] : null;
    const notes = cur.follow ? `${qs[qi].a}\nEarlier question: ${plain(q!.q)}\nTheir earlier answer: ${q!.answer.slice(0, 500)}` : qs[qi].a;
    const r = await fetch('/api/ask', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'interview', role: roleName, question: plain(cur.q), notes, answer, followup: cur.follow }),
    });
    const d = await r.json().catch(() => ({ error: 'PapaCode could not answer just now.' }));
    if (!r.ok || !d.reply) throw new Error(d.error || 'PapaCode could not answer just now.');
    if (typeof d.left === 'number' && d.left <= 3) { $('left').hidden = false; $('left').textContent = `${d.left} answers left today`; }
    return parse(d.reply);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    stopMic();
    const answer = ta.value.trim();
    if (!answer) { ta.focus(); return; }
    cur.answer = answer;
    bubble('you', esc(answer));
    send.disabled = true; send.textContent = 'Reading your answer…';
    try {
      const g = await grade(answer);
      cur.score = g.score; cur.feedback = g.feedback;
      turns.push(cur);
      bubble('papa', `<span class="aim-score">${g.score ?? '?'}/10</span> ${esc(g.feedback)}`, ' fb');
      if (!cur.follow && g.follow) ask(g.follow, true, cur.href);
      else { qi++; nextMain(); }
    } catch (err) {
      bubble('papa', `${esc((err as Error).message)} Your answers so far still count: press End interview to see your score.`, ' warn');
    } finally { send.disabled = false; send.textContent = 'Send answer →'; }
  });
  $('skip').addEventListener('click', () => {
    stopMic();
    turns.push({ ...cur, answer: '', score: 0, feedback: 'Skipped.' });
    bubble('you', '<i>(skipped)</i>');
    qi++; nextMain();
  });
  $('end').addEventListener('click', () => finish());

  function finish() {
    if (done) return; done = true;
    stopMic(); if ('speechSynthesis' in window) speechSynthesis.cancel();
    const graded = turns.filter((t) => t.score != null);
    const pct = graded.length ? Math.round((graded.reduce((a, t) => a + t.score!, 0) / (graded.length * 10)) * 100) : 0;
    const verdict = pct >= 75 ? 'Strong hire signal. Interview ready! 🎉' : pct >= 50 ? 'Promising. Tighten the gaps below.' : 'Keep practising: read the model answers below, then try again.';
    if (graded.length) {
      const b = store.get<Record<string, string>>('pc-mock', {}), k = `ai-${role}`;
      if (pct > (b[k] ? parseInt(b[k]) : -1)) { b[k] = `${pct}% (AI interview)`; store.set('pc-mock', b); }
    }
    box.innerHTML = `
      <div class="quiz-end"><p class="quiz-big">Your score: ${pct}% <small>(${graded.length} answer${graded.length === 1 ? '' : 's'} graded)</small></p>
      <p>${verdict}</p><button type="button" class="iq-btn" data-again>Another interview</button></div>
      <h2>Your interview</h2>
      <ol class="mock-review">${turns.map((t) => `<li class="${(t.score ?? 0) >= 6 ? 'ok' : 'no'}"><b>${t.score ?? '?'}/10</b> ${t.follow ? '<i>Follow-up:</i> ' + esc(t.q) : `<a href="${t.href}">${t.q}</a>`}<br>
        <span>${esc(t.feedback)}</span></li>`).join('') || '<li>No answers yet.</li>'}</ol>
      <p class="aim-note">Every question links to its model answer. Your interviewer is an AI: treat the score as practice feedback, not a verdict.</p>`;
    box.querySelector('[data-again]')!.addEventListener('click', () => { box.hidden = true; document.getElementById('aim-setup')?.scrollIntoView(); });
    if (pct >= 75) cheer();
    box.scrollIntoView();
  }

  bubble('papa', `Hi, I'll be your interviewer for this ${esc(roleName)} round: ${qs.length} questions, and I may ask a follow-up. Answer out loud or type. Take your time. Let's begin.`);
  nextMain();
}
