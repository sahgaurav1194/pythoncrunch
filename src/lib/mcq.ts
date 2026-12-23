// Client helper for A-D quiz forms rendered with the .iq-quiz markup (fieldset of .iq-opt radios + .iq-submit + .iq-result).
// Used by part quizzes and the daily question. Calls onAnswer(pick, right) once per question.
const L = 'ABCD';
export function mark(f: HTMLFormElement, pick: number | null) {
  const c = Number(f.dataset.correct);
  f.querySelectorAll<HTMLElement>('.iq-opt').forEach((o, k) => {
    const r = o.querySelector('input')!; r.disabled = pick != null; r.checked = pick === k;
    o.classList.toggle('right', pick != null && k === c); o.classList.toggle('wrong', pick != null && k === pick && k !== c);
  });
  const b = f.querySelector<HTMLElement>('.iq-submit'); if (b) b.hidden = pick != null;
  const res = f.querySelector('.iq-result')!;
  res.className = 'iq-result' + (pick == null ? '' : pick === c ? ' ok' : ' no');
  f.querySelectorAll<HTMLElement>('.mcq-why').forEach((w) => { const k = Number(w.dataset.k); w.hidden = pick == null || pick === c || (k !== pick && k !== c); });
  const own = pick != null && pick !== c && f.querySelector(`.mcq-why[data-k="${pick}"]`);
  if (own) res.after(own); // the learner's pick first, then the right answer
  res.textContent = pick == null ? '' : pick === c ? `✓ Correct! It is ${L[c]}.` : `✗ Not quite. The answer is ${L[c]}.`;
}
export function wire(f: HTMLFormElement, onAnswer: (pick: number, right: boolean) => void) {
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const r = f.querySelector<HTMLInputElement>('input:checked');
    if (!r) { f.querySelector('.iq-result')!.textContent = 'Pick an option first.'; return; }
    const pick = Number(r.value);
    mark(f, pick); onAnswer(pick, pick === Number(f.dataset.correct));
  });
}
export const store = {
  get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
export const cheer = () => import('./confetti').then((m) => m.confetti());
