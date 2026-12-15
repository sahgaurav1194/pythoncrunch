// "Papa says hello": a cartoon Papa walks in beside the Ask Papa button, waves and says hi, once per visit.
// Loaded by Base.astro only after the page has loaded and the browser is idle, so it never slows the page.
// Plain inline SVG + CSS keyframes (no animation library); prefers-reduced-motion gets a still Papa.
const SVG = `<svg class="pp" viewBox="0 0 160 220" width="160" height="220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse class="pp-shadow" cx="80" cy="214" rx="38" ry="5" fill="#1d1a16" opacity=".18"/><g class="pp-leg pp-leg-b" style="transform-origin:70px 156px"><g transform="translate(0 156)"><path d="M70 0 v50" stroke="#1d1a16" stroke-width="17" stroke-linecap="round"/><path d="M70 0 v50" stroke="#6b4a32" stroke-width="12" stroke-linecap="round"/><path d="M63 57 q0 -9 10 -9 h6 q9 0 9 8 v3 h-25z" fill="#1d1a16" stroke="#1d1a16" stroke-width="3" stroke-linejoin="round"/></g></g><g class="pp-leg pp-leg-f" style="transform-origin:90px 156px"><g transform="translate(0 156)"><path d="M90 0 v50" stroke="#1d1a16" stroke-width="17" stroke-linecap="round"/><path d="M90 0 v50" stroke="#6b4a32" stroke-width="12" stroke-linecap="round"/><path d="M83 57 q0 -9 10 -9 h6 q9 0 9 8 v3 h-25z" fill="#1d1a16" stroke="#1d1a16" stroke-width="3" stroke-linejoin="round"/></g></g><g class="pp-bob"><g class="pp-arm pp-arm-b" style="transform-origin:58px 98px"><g transform="translate(58 98)"><path d="M0 0 q-6 22 -4 40" fill="none" stroke="#1d1a16" stroke-width="16" stroke-linecap="round"/><path d="M0 0 q-6 22 -4 40" fill="none" stroke="#2f5f8f" stroke-width="11" stroke-linecap="round"/><circle cx="-4" cy="46" r="8" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/></g></g><path d="M54 100 q0 -10 12 -10 h28 q12 0 12 10 v58 h-52z" fill="#2f5f8f" stroke="#1d1a16" stroke-width="3.5" stroke-linejoin="round"/><path d="M73 90 l7 30 l7 -30z" fill="#fffaf1" stroke="#1d1a16" stroke-width="2.5" stroke-linejoin="round"/><path d="M71 92 l9 4 l9 -4 v8 l-9 -4 l-9 4z" fill="#ffd43b" stroke="#1d1a16" stroke-width="2.2" stroke-linejoin="round"/><circle cx="80" cy="128" r="2.2" fill="#1d1a16"/><circle cx="80" cy="141" r="2.2" fill="#1d1a16"/><g class="pp-head" style="transform-origin:80px 86px"><path d="M52 54 q-4 -10 6 -16 M108 54 q4 -10 -6 -16" stroke="#1d1a16" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M52 54 q-4 -10 6 -16 M108 54 q4 -10 -6 -16" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="80" cy="58" r="28" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3.5"/><ellipse cx="52" cy="62" rx="5" ry="7" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/><ellipse cx="108" cy="62" rx="5" ry="7" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/><path d="M62 44 q7 -6 14 -1 M84 43 q7 -5 14 1" stroke="#1d1a16" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M62 44 q7 -6 14 -1 M84 43 q7 -5 14 1" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/><g class="pp-eyes"><circle cx="70" cy="55" r="2.8" fill="#1d1a16"/><circle cx="90" cy="55" r="2.8" fill="#1d1a16"/></g><circle cx="70" cy="55" r="8.5" fill="none" stroke="#1d1a16" stroke-width="5.5"/><circle cx="90" cy="55" r="8.5" fill="none" stroke="#1d1a16" stroke-width="5.5"/><circle cx="70" cy="55" r="8.5" fill="none" stroke="#ffd43b" stroke-width="2.6"/><circle cx="90" cy="55" r="8.5" fill="none" stroke="#ffd43b" stroke-width="2.6"/><path d="M78.5 54 q1.5 -2 3 0" stroke="#ffd43b" stroke-width="2.5" fill="none"/><ellipse cx="80" cy="66" rx="5" ry="4.5" fill="#e7ad82" stroke="#1d1a16" stroke-width="2.5"/><path d="M80 70 C72 66 62 68 58 76 C55 84 52 94 44 98 C56 100 66 90 70 80 C74 76 78 76 80 77 C82 76 86 76 90 80 C94 90 104 100 116 98 C108 94 105 84 102 76 C98 68 88 66 80 70Z" fill="#fff" stroke="#1d1a16" stroke-width="3" stroke-linejoin="round"/><path d="M74 82 q6 4 12 0" stroke="#1d1a16" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><g class="pp-arm pp-arm-f" style="transform-origin:102px 98px"><g transform="translate(102 98)"><path d="M0 0 q6 22 4 40" fill="none" stroke="#1d1a16" stroke-width="16" stroke-linecap="round"/><path d="M0 0 q6 22 4 40" fill="none" stroke="#2f5f8f" stroke-width="11" stroke-linecap="round"/><circle cx="4" cy="46" r="8" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/></g></g></g></svg>`;

const CSS = `
.pp-stage { position: fixed; z-index: 41; right: 14px; bottom: 66px; display: flex; align-items: flex-end; pointer-events: none; transform-origin: 100% 100%; }
.pp-stage.bye { animation: pp-exit .45s ease-in both; }
.pp-stage .pp { width: 112px; height: 154px; overflow: visible; pointer-events: auto; cursor: pointer; animation: pp-walk 2.4s linear both; }
.pp-leg-f, .pp-arm-b { animation: pp-swing .4s ease-in-out 6 alternate; }
.pp-leg-b { animation: pp-swing .4s ease-in-out 6 alternate-reverse; }
.pp-bob { animation: pp-bob .2s ease-in-out 12 alternate; }
.pp-arm-f { animation: pp-swing .4s ease-in-out 6 alternate-reverse, pp-wave .5s ease-in-out 2.5s 6 alternate; }
.pp-head { animation: pp-tilt .6s ease-in-out 2.5s 2 alternate; }
.pp-say { position: relative; pointer-events: auto; display: flex; align-items: flex-start; margin: 0 -4px 104px 0; max-width: min(250px, calc(100vw - 130px)); background: var(--panel); color: var(--ink); border: 2px solid var(--line); border-radius: 14px; box-shadow: var(--shadow); animation: pp-pop .35s cubic-bezier(.2, 1.5, .4, 1) 2.45s both; }
.pp-say::after { content: ''; position: absolute; right: -9px; bottom: 14px; width: 13px; height: 13px; background: var(--panel); border: solid var(--line); border-width: 2px 2px 0 0; transform: rotate(45deg); }
.pp-msg { flex: 1; min-width: 0; text-align: left; padding: 9px 2px 10px 13px; background: none; border: 0; color: inherit; font: 500 13px/1.4 var(--mono); cursor: pointer; overflow-wrap: anywhere; }
.pp-msg b { display: block; font-size: 14px; margin-bottom: 1px; }
.pp-x { flex: none; margin: 3px 3px 0 0; width: 26px; height: 26px; background: none; border: 0; border-radius: 50%; color: var(--muted); font-size: 13px; cursor: pointer; }
.pp-x:hover, .pp-x:focus-visible { background: var(--bg); color: var(--ink); }
body:has(#pc-install:not([hidden])) .pp-stage { bottom: 136px; }
@keyframes pp-walk { from { transform: translateX(170px); } }
@keyframes pp-swing { from { transform: rotate(-22deg); } to { transform: rotate(22deg); } }
@keyframes pp-bob { to { transform: translateY(-3px); } }
@keyframes pp-wave { from { transform: rotate(-150deg); } to { transform: rotate(-115deg); } }
@keyframes pp-tilt { to { transform: rotate(-6deg); } }
@keyframes pp-pop { from { opacity: 0; transform: scale(.6); transform-origin: 100% 100%; } }
@keyframes pp-exit { to { opacity: 0; transform: translateY(56px) scale(.25); } }
@media (max-width: 560px) {
  .pp-stage { right: 4px; bottom: 56px; }
  .pp-stage .pp { width: 84px; height: 116px; }
  .pp-say { margin-bottom: 76px; max-width: calc(100vw - 100px); }
  .pp-msg { font-size: 12px; padding: 7px 0 8px 10px; }
  .pp-msg b { font-size: 12.5px; }
  body:has(#pc-install:not([hidden])) .pp-stage { bottom: 126px; }
}
@media print { .pp-stage { display: none !important; } }
`;

export function greet(fab: HTMLElement) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const stage = document.createElement('div');
  stage.className = 'pp-stage';
  stage.setAttribute('role', 'status');
  const say = document.createElement('div');
  say.className = 'pp-say';
  const msg = document.createElement('button');
  msg.type = 'button';
  msg.className = 'pp-msg';
  const b = document.createElement('b');
  b.textContent = "Hi, I'm Papa! 👋";
  const lesson = fab.dataset.lesson;
  msg.append(b, lesson ? `Stuck on “${lesson}”? Ask me anything.` : 'Ask me anything.');
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'pp-x';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '✕';
  say.append(msg, x);
  stage.append(say);
  stage.insertAdjacentHTML('beforeend', SVG);
  document.body.append(stage);

  let gone = false;
  const bye = () => {
    if (gone) return;
    gone = true;
    stage.classList.add('bye');
    setTimeout(() => { stage.remove(); style.remove(); }, 450);
  };
  const open = () => { bye(); fab.click(); };
  msg.addEventListener('click', open);
  stage.querySelector('svg')?.addEventListener('click', open);
  x.addEventListener('click', bye);
  fab.addEventListener('click', bye, { once: true });
  // Phones: Papa hops into the button after his hello (or on the first scroll/tap) so the lesson stays clear.
  const phone = matchMedia('(max-width: 560px)').matches;
  setTimeout(bye, phone ? 7000 : 14000);
  if (phone) setTimeout(() => {
    addEventListener('scroll', bye, { once: true, passive: true });
    addEventListener('pointerdown', (e) => { if (!stage.contains(e.target as Node)) bye(); }, { once: true });
  }, 2600);
}
