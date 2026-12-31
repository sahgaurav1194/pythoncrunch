// "Papa says hello": once per visit Cardigan Papa pops up beside the round Ask PapaCode button, kicks it into the
// corner, waves, and a bubble asks for your doubt. Loaded by Base.astro only after the page has loaded and the
// browser is idle, so it never slows the page. Plain inline SVG + CSS keyframes (no animation library);
// prefers-reduced-motion gets a still Papa (the global reduced-motion rule turns the keyframes off).
const SVG = `<svg class="pp" viewBox="0 0 160 220" width="160" height="220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse class="pp-shadow" cx="80" cy="214" rx="38" ry="5" fill="#1d1a16" opacity=".18"/><g class="pp-leg pp-leg-b" style="transform-origin:70px 156px"><g transform="translate(0 156)"><path d="M70 0 v50" stroke="#1d1a16" stroke-width="17" stroke-linecap="round"/><path d="M70 0 v50" stroke="#6b4a32" stroke-width="12" stroke-linecap="round"/><path d="M63 57 q0 -9 10 -9 h6 q9 0 9 8 v3 h-25z" fill="#1d1a16" stroke="#1d1a16" stroke-width="3" stroke-linejoin="round"/></g></g><g class="pp-leg pp-leg-f" style="transform-origin:90px 156px"><g transform="translate(0 156)"><path d="M90 0 v50" stroke="#1d1a16" stroke-width="17" stroke-linecap="round"/><path d="M90 0 v50" stroke="#6b4a32" stroke-width="12" stroke-linecap="round"/><path d="M83 57 q0 -9 10 -9 h6 q9 0 9 8 v3 h-25z" fill="#1d1a16" stroke="#1d1a16" stroke-width="3" stroke-linejoin="round"/></g></g><g class="pp-bob"><g class="pp-arm pp-arm-b" style="transform-origin:58px 98px"><g transform="translate(58 98)"><path d="M0 0 q-6 22 -4 40" fill="none" stroke="#1d1a16" stroke-width="16" stroke-linecap="round"/><path d="M0 0 q-6 22 -4 40" fill="none" stroke="#2f5f8f" stroke-width="11" stroke-linecap="round"/><circle cx="-4" cy="46" r="8" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/></g></g><path d="M54 100 q0 -10 12 -10 h28 q12 0 12 10 v58 h-52z" fill="#2f5f8f" stroke="#1d1a16" stroke-width="3.5" stroke-linejoin="round"/><path d="M73 90 l7 30 l7 -30z" fill="#fffaf1" stroke="#1d1a16" stroke-width="2.5" stroke-linejoin="round"/><path d="M71 92 l9 4 l9 -4 v8 l-9 -4 l-9 4z" fill="#ffd43b" stroke="#1d1a16" stroke-width="2.2" stroke-linejoin="round"/><circle cx="80" cy="128" r="2.2" fill="#1d1a16"/><circle cx="80" cy="141" r="2.2" fill="#1d1a16"/><g class="pp-head" style="transform-origin:80px 86px"><path d="M52 54 q-4 -10 6 -16 M108 54 q4 -10 -6 -16" stroke="#1d1a16" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M52 54 q-4 -10 6 -16 M108 54 q4 -10 -6 -16" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="80" cy="58" r="28" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3.5"/><ellipse cx="52" cy="62" rx="5" ry="7" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/><ellipse cx="108" cy="62" rx="5" ry="7" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/><path d="M62 44 q7 -6 14 -1 M84 43 q7 -5 14 1" stroke="#1d1a16" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M62 44 q7 -6 14 -1 M84 43 q7 -5 14 1" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/><g class="pp-eyes"><circle cx="70" cy="55" r="2.8" fill="#1d1a16"/><circle cx="90" cy="55" r="2.8" fill="#1d1a16"/></g><circle cx="70" cy="55" r="8.5" fill="none" stroke="#1d1a16" stroke-width="5.5"/><circle cx="90" cy="55" r="8.5" fill="none" stroke="#1d1a16" stroke-width="5.5"/><circle cx="70" cy="55" r="8.5" fill="none" stroke="#ffd43b" stroke-width="2.6"/><circle cx="90" cy="55" r="8.5" fill="none" stroke="#ffd43b" stroke-width="2.6"/><path d="M78.5 54 q1.5 -2 3 0" stroke="#ffd43b" stroke-width="2.5" fill="none"/><ellipse cx="80" cy="66" rx="5" ry="4.5" fill="#e7ad82" stroke="#1d1a16" stroke-width="2.5"/><path d="M80 70 C72 66 62 68 58 76 C55 84 52 94 44 98 C56 100 66 90 70 80 C74 76 78 76 80 77 C82 76 86 76 90 80 C94 90 104 100 116 98 C108 94 105 84 102 76 C98 68 88 66 80 70Z" fill="#fff" stroke="#1d1a16" stroke-width="3" stroke-linejoin="round"/><path d="M74 82 q6 4 12 0" stroke="#1d1a16" stroke-width="2.5" fill="none" stroke-linecap="round"/></g><g class="pp-arm pp-arm-f" style="transform-origin:102px 98px"><g transform="translate(102 98)"><path d="M0 0 q6 22 4 40" fill="none" stroke="#1d1a16" stroke-width="16" stroke-linecap="round"/><path d="M0 0 q6 22 4 40" fill="none" stroke="#2f5f8f" stroke-width="11" stroke-linecap="round"/><circle cx="4" cy="46" r="8" fill="#f5c9a0" stroke="#1d1a16" stroke-width="3"/></g></g></g></svg>`;

// --kick: how far left of its corner the button starts before Papa kicks it home.
const CSS = `
.pp-stage { --kick: 134px; position: fixed; z-index: 41; right: calc(16px + 60px + var(--kick) - 6px); bottom: calc(10px + var(--tab-h)); pointer-events: none; }
.pp-stage .pp { display: block; width: 112px; height: 154px; overflow: visible; pointer-events: auto; cursor: pointer; animation: pp-rise .6s cubic-bezier(.2, 1.3, .4, 1) both; }
.pp-stage.bye .pp { animation: pp-sink .45s ease-in both; }
.pp-stage .pp-leg-f { animation: pp-kick 1s ease-in-out .9s both; }
.pp-stage .pp-arm-b { animation: pp-windup 1s ease-in-out .9s both; }
.pp-stage .pp-arm-f { animation: pp-wave .45s ease-in-out 1.9s 3 alternate; }
.pp-stage .pp-head { animation: pp-tilt .5s ease-in-out 1s 2 alternate; }
.ask-fab.pp-roll { animation: pp-roll .65s cubic-bezier(.2, .7, .3, 1) 1.15s both, pp-bounce .3s ease-out 1.8s 2 alternate; }
.pp-say { position: fixed; z-index: 41; right: 12px; bottom: calc(86px + var(--tab-h)); display: flex; align-items: flex-start; max-width: min(270px, calc(100vw - 24px)); background: var(--panel); color: var(--ink); border: 2px solid var(--line); border-radius: 14px; box-shadow: var(--shadow); transform-origin: 88% 100%; animation: pp-pop .35s cubic-bezier(.2, 1.5, .4, 1) 3.2s both; }
.pp-say.bye { animation: pp-out .25s ease both; }
.pp-say::after { content: ''; position: absolute; right: 28px; bottom: -9px; width: 13px; height: 13px; background: var(--panel); border: solid var(--line); border-width: 0 2px 2px 0; transform: rotate(45deg); }
.pp-msg { flex: 1; min-width: 0; text-align: left; padding: 9px 2px 10px 13px; background: none; border: 0; color: inherit; font: 500 13px/1.4 var(--mono); cursor: pointer; overflow-wrap: anywhere; }
.pp-msg b { display: block; font-size: 14px; margin-bottom: 1px; }
.pp-x { flex: none; margin: 3px 3px 0 0; width: 26px; height: 26px; background: none; border: 0; border-radius: 50%; color: var(--muted); font-size: 13px; cursor: pointer; }
.pp-x:hover, .pp-x:focus-visible { background: var(--bg); color: var(--ink); }
body:has(#pc-install:not([hidden])) .pp-stage { bottom: calc(80px + var(--tab-h)); }
body:has(#pc-install:not([hidden])) .pp-say { bottom: calc(156px + var(--tab-h)); }
@keyframes pp-rise { from { transform: translateY(170px); } }
@keyframes pp-sink { to { transform: translateY(170px); } }
@keyframes pp-kick { 0%, 100% { transform: none; } 35% { transform: rotate(22deg); } 50%, 62% { transform: rotate(-62deg); } }
@keyframes pp-windup { 0%, 100% { transform: none; } 35% { transform: rotate(-25deg); } 55% { transform: rotate(30deg); } }
@keyframes pp-wave { from { transform: rotate(-150deg); } to { transform: rotate(-115deg); } }
@keyframes pp-tilt { to { transform: rotate(-6deg); } }
@keyframes pp-roll { from { transform: translateX(calc(-1 * var(--kick))) rotate(-360deg); } }
@keyframes pp-bounce { to { translate: 0 -10px; } }
@keyframes pp-pop { from { opacity: 0; transform: scale(.5); } }
@keyframes pp-out { to { opacity: 0; transform: translateY(6px); } }
@media (max-width: 560px) {
  .pp-stage { --kick: 104px; right: calc(12px + 52px + var(--kick) - 4px); bottom: calc(8px + var(--tab-h)); }
  .pp-stage .pp { width: 86px; height: 118px; }
  .pp-say { bottom: calc(74px + var(--tab-h)); max-width: calc(100vw - 24px); }
  .pp-msg { font-size: 12px; padding: 7px 0 8px 10px; }
  .pp-msg b { font-size: 13px; }
  body:has(#pc-install:not([hidden])) .pp-say { bottom: calc(144px + var(--tab-h)); }
}
@media print { .pp-stage, .pp-say { display: none !important; } }
`;

export function greet(fab: HTMLElement) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const phone = matchMedia('(max-width: 560px)').matches;

  const stage = document.createElement('div');
  stage.className = 'pp-stage';
  stage.innerHTML = SVG;
  if (phone) stage.style.setProperty('--kick', '104px');
  // The button rolls in from where Papa stands (same --kick as his stage).
  fab.style.setProperty('--kick', phone ? '104px' : '134px');

  const say = document.createElement('div');
  say.className = 'pp-say';
  say.setAttribute('role', 'status');
  const msg = document.createElement('button');
  msg.type = 'button';
  msg.className = 'pp-msg';
  const b = document.createElement('b');
  b.textContent = 'Ask PapaCode 👋';
  const lesson = fab.dataset.lesson;
  msg.append(b, lesson ? `Any doubt about “${lesson}”?` : "What's your doubt?");
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'pp-x';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '✕';
  say.append(msg, x);

  document.body.append(stage, say);
  fab.classList.add('pp-roll');
  fab.classList.remove('pp-wait');

  let papaGone = false, sayGone = false;
  const papaBye = () => {
    if (papaGone) return;
    papaGone = true;
    stage.classList.add('bye');
    setTimeout(() => { stage.remove(); fab.classList.remove('pp-roll'); }, 450);
  };
  const bye = () => {
    papaBye();
    if (sayGone) return;
    sayGone = true;
    say.classList.add('bye');
    setTimeout(() => { say.remove(); style.remove(); }, 450);
  };
  const open = () => { bye(); fab.click(); };
  msg.addEventListener('click', open);
  stage.querySelector('svg')?.addEventListener('click', open);
  x.addEventListener('click', bye);
  fab.addEventListener('click', bye, { once: true });
  // Papa ducks away after his wave, as the bubble pops up; the bubble stays a little longer (less on phones, or until the first scroll/tap).
  setTimeout(papaBye, 3300);
  setTimeout(bye, phone ? 8000 : 15000);
  if (phone) setTimeout(() => {
    addEventListener('scroll', bye, { once: true, passive: true });
    addEventListener('pointerdown', (e) => { if (!say.contains(e.target as Node) && !stage.contains(e.target as Node)) bye(); }, { once: true });
  }, 2500);
}
