// Python visualizer: type any Python, then step through it in the same code / memory / output view
// the lessons use. Python (Pyodide) loads only when the learner presses Visualize.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import PlayerShell from './PlayerShell';
import { Panes } from './LessonPlayer';
import type { Step } from './types';
import { decodeCode, encodeCode, visualize } from '../lib/visualize';

const EXAMPLES: [string, string][] = [
  ['Two names, one list', 'a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)\nprint(a is b)\nc = a[:]\nprint(c is a)'],
  ['A function call', 'def greet(name, times):\n    msg = "Hi " + name\n    return msg * times\n\nout = greet("Asha", 2)\nprint(out)'],
  ['Recursion', 'def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\n\nprint(fact(4))'],
  ['A class', 'class Dog:\n    def __init__(self, name):\n        self.name = name\n        self.tricks = []\n\nrex = Dog("Rex")\nrex.tricks.append("sit")\nprint(rex.tricks)'],
  ['Counting words', 'words = "the cat and the hat".split()\ncounts = {}\nfor w in words:\n    counts[w] = counts.get(w, 0) + 1\nprint(counts)'],
  ['Mutable default trap', 'def add(item, bag=[]):\n    bag.append(item)\n    return bag\n\nprint(add(1))\nprint(add(2))'],
];

const printsAt = (s: Step, f: number) => f > 0 && s.frames[f].stdout !== s.frames[f - 1].stdout;

export default function Visualizer() {
  const [code, setCode] = useState(EXAMPLES[0][1]);
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [run, setRun] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const out = useRef<HTMLDivElement>(null);

  const go = async (src = code) => {
    if (busy || !src.trim()) return;
    setError(''); setCopied(false);
    const r = await visualize(src, setBusy);
    setBusy('');
    if (!r.frames.length) { setStep(null); setError(r.error || 'Nothing to show.'); return; }
    const n = r.frames.length;
    setStep({
      title: r.error ? 'Your code (stopped with an error)' : 'Your code, step by step',
      code: src,
      explain: { beginner: '', interview: '' },
      takeaway: '', interview: { q: '', a: '' },
      frames: r.frames, pic: r.pic ?? undefined,
    });
    setRun((x) => x + 1);
    history.replaceState(null, '', '#code=' + encodeCode(src));
    if (n) requestAnimationFrame(() => out.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  // open a shared link (#code=...) and run it straight away
  useEffect(() => {
    const m = location.hash.match(/^#code=([\w-]+)/);
    const c = m && decodeCode(m[1]);
    if (c) { setCode(c); go(c); }
  }, []);

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); return; }
    if (e.key !== 'Tab' || e.shiftKey) return;
    e.preventDefault();
    const t = e.currentTarget, s = t.selectionStart, end = t.selectionEnd;
    const next = code.slice(0, s) + '    ' + code.slice(end);
    setCode(next);
    requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 4; });
  };

  const share = async () => {
    const url = `${location.origin}${location.pathname}#code=${encodeCode(code)}`;
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
  };

  const lines = code.split('\n').length;
  return (
    <div className="viz">
      <div className="practice viz-editor">
        <div className="practice-head">
          <span className="practice-tag">Python</span>
          <h2 className="viz-h">Your code</h2>
          <label className="viz-ex">
            <span className="sr">Load an example</span>
            <select value="" onChange={(e) => { const x = EXAMPLES[+e.target.value]; if (x) { setCode(x[1]); setStep(null); setError(''); } }}>
              <option value="">Examples…</option>
              {EXAMPLES.map(([t], i) => <option key={t} value={i}>{t}</option>)}
            </select>
          </label>
        </div>
        <textarea ref={area} className="practice-code" value={code} rows={Math.min(18, Math.max(8, lines + 1))} spellCheck={false}
          aria-label="Python code to visualize" autoCapitalize="off" autoCorrect="off"
          onChange={(e) => setCode(e.target.value)} onKeyDown={onKey} />
        <div className="practice-bar">
          <button type="button" className="pr-run" onClick={() => go()} disabled={!!busy}>▶ Visualize</button>
          <button type="button" className="pr-ghost" onClick={share}>{copied ? '✓ Link copied' : '🔗 Copy link'}</button>
          <span className="viz-note">{lines}/60 lines · up to 1,000 steps · Ctrl+Enter runs</span>
        </div>
        {busy && <p className="practice-busy">{busy}</p>}
        {error && <pre className="practice-err" role="alert">{error}</pre>}
      </div>
      <div ref={out}>
        {step && <PlayerShell key={run} bare steps={[step]} frames={(s) => s.frames.length} reveal={printsAt} delay={900}
          render={(s, f, guess) => <Panes step={s} f={f} guess={guess} />} />}
      </div>
    </div>
  );
}
