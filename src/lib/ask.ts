// "Ask PapaCode" chat panel. Loaded on the first tap of the bubble in Base.astro, so pages stay light.
// Talks to POST /api/ask (worker/index.ts), sending the chat so far plus what the page shows right now.
import css from './ask.css?inline'; // injected below (a plain CSS import from a lazy chunk gets dropped)

type Msg = { role: 'user' | 'assistant'; content: string };

const STARTERS = ['Explain this simply', 'Give me a hint', 'Why do interviewers ask this?'];
const MAX_CONTEXT = 3800;
const KEY = 'pc-ask';

let panel: HTMLElement | null = null;
let fab: HTMLElement | null = null;
let log: HTMLElement;
let input: HTMLTextAreaElement;
let send: HTMLButtonElement;
let left: HTMLElement;
let chat: Msg[] = [];
let busy = false;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Tiny, safe Markdown: code blocks, inline code, bold, lists and paragraphs (everything escaped first). */
export function render(md: string): string {
  const parts = md.split(/```[^\n`]*\n?([\s\S]*?)(?:```|$)/);
  return parts.map((part, i) => {
    if (i % 2) return `<pre><code>${esc(part.replace(/\n$/, ''))}</code></pre>`;
    return part.trim().split(/\n{2,}/).filter(Boolean).map((block) => {
      const inline = (t: string) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      const lines = block.split('\n');
      if (lines.every((l) => /^\s*([-*]|\d+[.)])\s+/.test(l))) {
        const tag = /^\s*\d/.test(lines[0]) ? 'ol' : 'ul';
        return `<${tag}>${lines.map((l) => `<li>${inline(l.replace(/^\s*([-*]|\d+[.)])\s+/, ''))}</li>`).join('')}</${tag}>`;
      }
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    }).join('');
  }).join('');
}

/** What the learner is looking at: the lesson step, question or game on screen. */
function pageContext(): string {
  const root = document.querySelector<HTMLElement>('[data-ask-context]') || document.querySelector('main');
  const text = (root?.innerText || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return text.slice(0, MAX_CONTEXT);
}

function save() {
  try { sessionStorage.setItem(KEY, JSON.stringify({ path: location.pathname, chat: chat.slice(-12) })); } catch {}
}

function restore() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (s && s.path === location.pathname && Array.isArray(s.chat)) chat = s.chat;
  } catch {}
}

function bubble(role: Msg['role'] | 'note', html: string) {
  const el = document.createElement('div');
  el.className = `ask-msg ${role}`;
  el.innerHTML = html;
  log.appendChild(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

function drawAll() {
  log.innerHTML = '';
  bubble('assistant', render("Hi, I'm your PapaCode tutor! Ask me anything about this page or coding in general. I'll give hints first, so you still get to solve things yourself."));
  for (const m of chat) bubble(m.role, m.role === 'user' ? `<p>${esc(m.content)}</p>` : render(m.content));
  const chips = document.createElement('div');
  chips.className = 'ask-chips';
  chips.hidden = chat.length > 0;
  for (const s of STARTERS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = s;
    b.addEventListener('click', () => ask(s));
    chips.appendChild(b);
  }
  log.appendChild(chips);
}

async function ask(text: string) {
  text = text.trim();
  if (!text || busy) return;
  busy = true; send.disabled = true;
  log.querySelector('.ask-chips')?.remove();
  chat.push({ role: 'user', content: text.slice(0, 600) });
  bubble('user', `<p>${esc(text)}</p>`);
  input.value = '';
  const wait = bubble('assistant', '<p class="ask-typing" aria-label="PapaCode is typing"><span></span><span></span><span></span></p>');
  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: chat.slice(-10), page: { title: document.title, path: location.pathname, context: pageContext() } }),
    });
    const data = await res.json().catch(() => ({})) as { reply?: string; error?: string; left?: number };
    if (res.ok && data.reply) {
      chat.push({ role: 'assistant', content: data.reply });
      wait.innerHTML = render(data.reply);
    } else {
      chat.pop();
      wait.className = 'ask-msg note';
      wait.innerHTML = `<p>${esc(data.error || (res.status === 404 ? 'Ask PapaCode works on the live site (papacode.dev).' : 'PapaCode could not answer just now. Please try again.'))}</p>`;
    }
    if (typeof data.left === 'number') left.textContent = `${data.left} question${data.left === 1 ? '' : 's'} left today`;
  } catch {
    chat.pop();
    wait.className = 'ask-msg note';
    wait.innerHTML = '<p>You seem to be offline. Ask PapaCode needs the internet.</p>';
  }
  save();
  log.scrollTop = log.scrollHeight;
  busy = false; send.disabled = false;
  input.focus();
}

function close() {
  if (!panel) return;
  panel.hidden = true;
  fab?.setAttribute('aria-expanded', 'false');
  fab?.focus();
}

function build() {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  panel = document.createElement('section');
  panel.className = 'ask';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Ask PapaCode, the AI tutor');
  const logo = fab?.querySelector('svg')?.outerHTML || '';
  panel.innerHTML = `
    <header class="ask-head">${logo}<b>Ask PapaCode</b><span class="ask-beta">beta</span>
      <button type="button" class="ask-new" title="Start a new chat">New</button>
      <button type="button" class="ask-close" aria-label="Close chat">×</button></header>
    <div class="ask-log" aria-live="polite"></div>
    <form class="ask-form">
      <textarea rows="2" maxlength="600" placeholder="Ask about this page or any code…" aria-label="Your question"></textarea>
      <button type="submit" class="ask-send" aria-label="Send">➤</button>
    </form>
    <p class="ask-foot"><span class="ask-left">AI answers can be wrong. 20 questions a day.</span> <a href="/privacy/#ask-papa">Privacy</a></p>`;
  document.body.appendChild(panel);
  log = panel.querySelector('.ask-log')!;
  input = panel.querySelector('textarea')!;
  send = panel.querySelector('.ask-send')!;
  left = panel.querySelector('.ask-left')!;
  panel.querySelector('.ask-close')!.addEventListener('click', close);
  panel.querySelector('.ask-new')!.addEventListener('click', () => { chat = []; save(); drawAll(); input.focus(); });
  panel.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  restore();
  drawAll();
}

/** Opens the chat; with `question`, sends it straight away (used by "Explain my error"). */
export function openAsk(button: HTMLElement, question?: string) {
  fab = button;
  if (!panel) build();
  panel!.hidden = false;
  fab.setAttribute('aria-expanded', 'true');
  input.focus();
  if (question) ask(question);
}
