// Shared lesson chrome for every player: step list, level toggle, controls, Takeaway and Interview cards.
// The course-specific canvas comes from `render`. The shell owns:
// - autoplay through the whole lesson (Play keeps going into the next step) at 0.5x-2x speed
// - a lesson-wide progress slider (ticks mark where each step starts)
// - "predict the output": frames where `reveal` is true hide their new output until the learner taps Reveal
// - "what happens next": frames where the player gives a `quiz` ask about the next move in the picture (src/lib/picQuiz.ts)
// - a short slide-in when the step changes, swipe left/right on phones, a focus (full screen) view
// - confetti when the last frame of the last step is reached
// - predict choices: when the player gives `answer`, the learner picks from 2-3 outputs (the others come from other
//   frames of the same lesson) and right picks count toward a score (localStorage pc-predict-score: {right, tried})
// - the free-preview gate: past the first part of a course, "Save your progress" (sign up / sign in) to go on (src/lib/gate.ts)
// - Beginner mode hides the Interview angle card in a course's first part (`part` 0), so first lessons stay simple
// - voice narration (lessons with clips from scripts/voice.py): a volume slider (lowest = mute, the default;
//   pc-voice-vol) reads each step's explanation aloud; autoplay waits for the clip before the next step.
//   Volume goes through a Web Audio gain node, because iPhones ignore <audio>.volume. A "Listen" button in the
//   header turns it on from the first step; the choice is remembered (pc-voice-vol, last level in pc-voice-on).
// - after a learner's first finished lesson, a card offers a free account (signed out only; that once, autoplay waits)
// - no dead end: on the last frame Next becomes "Next lesson" (data from NextUp.astro), and autoplay counts down
//   UP_SECS and opens it by itself. sessionStorage pc-flow carries autoplay and the focus view to that page.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type TouchEvent } from 'react';
import Inline from './Inline';
import { finishLesson, startLesson, visitLesson } from '../lib/progress';
import { gateAllows, gateOff, signedIn } from '../lib/gate';
import type { StepText } from './course-types';

type Mode = 'beginner' | 'interview' | 'hinglish';
const LABEL: Record<Mode, string> = { beginner: 'Beginner', interview: 'Interview prep', hinglish: 'Hinglish' };
const SPEEDS = [0.5, 1, 1.5, 2];
const UP_SECS = 8;
interface NextUp { href: string; title: string; last: boolean; part: string | null; level: string | null; quiz: string | null; practice: boolean }

function useStored<T extends string>(key: string, ok: (v: string) => boolean, fallback: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(fallback);
  useEffect(() => { const s = localStorage.getItem(key); if (s !== null && ok(s)) setV(s as T); }, []);
  return [v, (x: T) => { setV(x); try { localStorage.setItem(key, x); } catch {} }];
}

// a small stable hash, so the same frame always shows its choices in the same order
const hash = (t: string) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
const tooBig = (t: string) => t.length > 220 || t.split('\n').length > 6;

export default function PlayerShell<S extends StepText>({ steps, frames, render, reveal, answer, quiz, ask = 'What will this show?', part, delay = 1400, bare = false }: {
  steps: S[];
  frames: (s: S) => number;
  /** Draws the canvas. `guess` is non-null while the frame's new output is hidden: show it in place of that output. */
  render: (s: S, frame: number, guess: ReactNode | null) => ReactNode;
  /** True when frame `f` of step `s` prints or returns something worth predicting. */
  reveal?: (s: S, f: number) => boolean;
  /** The new output of a revealed frame as plain text, for multiple-choice predictions (null: no choices for this frame). */
  answer?: (s: S, f: number) => string | null;
  /** A question about the frame's next move, with its own choices (the first is right). */
  quiz?: (s: S, f: number) => { ask: string; list: string[] } | null;
  /** The question shown above the choices. */
  ask?: string;
  /** The lesson's part number in its course (0 = the first part, where Beginner mode hides the Interview angle). */
  part?: number;
  /** Milliseconds a frame stays on screen in autoplay (a function can give each frame its own time). */
  delay?: number | ((s: S, f: number) => number);
  /** One step with no lesson around it (the visualizer): no step list, level toggle, share, cards or progress tracking. */
  bare?: boolean;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [chosen, setMode] = useStored<Mode>('pc-mode', (v) => v in LABEL, 'beginner');
  // Hinglish (src/lib/hinglish.ts) only on lessons that have it; elsewhere that choice reads as Beginner
  const hasHi = !!steps[0]?.explain.hinglish;
  const mode: Mode = chosen === 'hinglish' && !hasHi ? 'beginner' : chosen;
  const [speedS, setSpeedS] = useStored<string>('pc-speed', (v) => SPEEDS.includes(+v), '1');
  const [predictS, setPredictS] = useStored<string>('pc-predict', (v) => v === 'on' || v === 'off', 'on');
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState<Set<string>>(() => new Set());
  const [focus, setFocus] = useState(false);
  const [up, setUp] = useState<NextUp | null>(null);
  const [count, setCount] = useState<number | null>(null); // seconds until autoplay opens the next lesson
  const [join, setJoin] = useState(false); // sign-up card after the very first finished lesson
  const root = useRef<HTMLDivElement>(null);
  const cheered = useRef(false);
  const stepList = useRef<HTMLOListElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [gated, setGated] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [score, setScore] = useState<{ right: number; tried: number } | null>(null);
  const speed = +speedS, predict = predictS === 'on';
  const simple = part === 0 && (mode === 'beginner' || mode === 'hinglish'); // first part, Beginner mode: no Interview angle yet
  // narration: one <audio> reused for every clip, so a phone unlocks it once on the first tap
  const [voiceBase, setVoiceBase] = useState<string | null | undefined>(undefined); // undefined: not looked up yet
  // keep room for the voice buttons until we know, so the control bar doesn't jump after load
  const hold = !bare && voiceBase === undefined ? { visibility: 'hidden' as const } : undefined;
  const [volS, setVolS] = useStored<string>('pc-voice-vol', (v) => /^\d+$/.test(v) && +v <= 100, '0');
  const gain = useRef<GainNode | null>(null);
  const [heard, setHeard] = useState(true);   // current step's clip finished (or none is playing)
  const audio = useRef<HTMLAudioElement | null>(null);
  const vol = +volS / 100;
  const voice = !!voiceBase && vol > 0;

  const step = steps[stepIdx];
  const last = frames(step) - 1;
  const f = Math.min(frameIdx, last);
  const counts = useMemo(() => steps.map(frames), [steps]);
  const starts = useMemo(() => counts.reduce<number[]>((a, n, i) => [...a, i ? a[i - 1] + counts[i - 1] : 0], []), [counts]);
  const total = counts.reduce((a, b) => a + b, 0);
  const pos = starts[stepIdx] + f;
  const atEnd = stepIdx === steps.length - 1 && f === last;
  const key = `${stepIdx}:${f}`;
  const q = useMemo(() => quiz?.(step, f) ?? null, [step, f]);
  const hidden = predict && (!!q || !!reveal?.(step, f)) && !shown.has(key);
  // every answer in the lesson: the pool other frames' choices are drawn from
  const pool = useMemo(() => {
    if (!answer || !reveal) return [] as string[];
    const all = new Set<string>();
    steps.forEach((s, i) => { for (let k = 0; k < counts[i]; k++) if (reveal(s, k)) { const a = answer(s, k)?.trim(); if (a && !tooBig(a)) all.add(a); } });
    return [...all];
  }, [steps]);
  const choices = useMemo(() => {
    if (hidden && q) return { right: q.list[0], list: [...q.list].sort((x, y) => hash(x + key) - hash(y + key)) };
    const right = hidden ? answer?.(step, f)?.trim() : null;
    if (!right || tooBig(right)) return null;
    const others = pool.filter((a) => a !== right)
      .sort((x, y) => Math.abs(x.length - right.length) - Math.abs(y.length - right.length) || hash(x + key) - hash(y + key))
      .slice(0, 2);
    if (!others.length) return null;
    return { right, list: [right, ...others].sort((x, y) => hash(x + key) - hash(y + key)) };
  }, [hidden, step, f, pool, q]);

  const clipUrl = () => `${voiceBase}${stepIdx}-${mode[0]}.mp3`; // b, i or h
  const playClip = (v = vol) => {
    let a = audio.current;
    if (!a) {
      a = audio.current = new Audio();
      a.onended = a.onerror = () => setHeard(true);
      try {
        const ctx = new AudioContext(), g = ctx.createGain();
        ctx.createMediaElementSource(a).connect(g).connect(ctx.destination);
        gain.current = g;
      } catch {}
    }
    setGain(v);
    (gain.current?.context as AudioContext | undefined)?.resume();
    const url = new URL(clipUrl(), location.href).href;
    if (a.src !== url) a.src = url;
    else if (a.ended) a.currentTime = 0;
    a.playbackRate = speed;
    setHeard(false);
    // a phone may refuse sound on a freshly opened page: stop, so the learner's tap on Play starts it with the voice
    a.play().catch((e) => { setHeard(true); if (e?.name === 'NotAllowedError') setPlaying(false); });
  };
  const stopClip = () => { audio.current?.pause(); setHeard(true); };
  const setGain = (v: number) => {
    if (gain.current) gain.current.gain.value = v;
    else if (audio.current) audio.current.volume = v;
  };
  // 0 mutes and stops the clip; moving up from 0 starts the step's clip (inside the tap, so phones allow it)
  const changeVol = (n: number) => {
    const was = voice;
    setVolS(String(n)); setGain(n / 100);
    if (n > 0) try { localStorage.setItem('pc-voice-on', String(n)); } catch {}
    if (n === 0) stopClip();
    else if (!was && voiceBase && !gated) playClip(n / 100);
  };
  const listen = () => {
    if (voice) return changeVol(0);
    let n = 80;
    try { const v = +(localStorage.getItem('pc-voice-on') || ''); if (v > 0 && v <= 100) n = v; } catch {}
    changeVol(n);
  };
  const show = () => setShown((s) => new Set(s).add(key));
  const pick = (c: string) => {
    if (!choices || picked[key]) return;
    setPicked((p) => ({ ...p, [key]: c }));
    let sc = { right: 0, tried: 0 };
    try { sc = { ...sc, ...JSON.parse(localStorage.getItem('pc-predict-score') || '{}') }; } catch {}
    sc = { right: sc.right + (c === choices.right ? 1 : 0), tried: sc.tried + 1 };
    setScore(sc);
    try { localStorage.setItem('pc-predict-score', JSON.stringify(sc)); } catch {}
    setTimeout(show, c === choices.right ? 700 : 1300);
  };
  const goStep = (i: number, keepPlaying = false) => { setStepIdx(i); setFrameIdx(0); if (!keepPlaying) setPlaying(false); };
  const openNext = (play = false) => {
    if (!up) return;
    setCount(null);
    try { sessionStorage.setItem('pc-flow', JSON.stringify({ to: up.href, play, focus })); } catch {}
    location.href = up.href;
  };
  const next = () => {
    if (gated) return;
    if (hidden) return show();
    if (f < last) setFrameIdx(f + 1);
    else if (stepIdx < steps.length - 1) goStep(stepIdx + 1);
    else openNext();
  };
  const prev = () => (f > 0 ? setFrameIdx(f - 1) : stepIdx > 0 && (setStepIdx(stepIdx - 1), setFrameIdx(counts[stepIdx - 1] - 1), setPlaying(false)));
  const seek = (p: number) => {
    let i = steps.length - 1;
    while (i > 0 && starts[i] > p) i--;
    setPlaying(false); setStepIdx(i); setFrameIdx(p - starts[i]);
  };
  const togglePlay = () => {
    if (count !== null) return setCount(null);
    if (playing) { audio.current?.pause(); return setPlaying(false); }
    if (gated) return;
    if (atEnd) { setStepIdx(0); setFrameIdx(0); }
    else if (voice && !heard) audio.current?.play().catch(() => setHeard(true));
    else if (voice && stepIdx === 0 && f === 0) playClip();
    setPlaying(true);
  };

  useEffect(() => { if (!bare) visitLesson(); }, []);
  useEffect(() => {
    if (bare) return;
    try { setUp(JSON.parse(document.querySelector<HTMLElement>('[data-next-up]')?.dataset.nextUp || 'null')); } catch {}
    // arriving from the lesson before: straight to the player, still playing if it was
    try {
      const flow = JSON.parse(sessionStorage.getItem('pc-flow') || 'null');
      sessionStorage.removeItem('pc-flow');
      if (flow?.to !== location.pathname) return;
      if (flow.focus) setFocus(true);
      if (flow.play) setPlaying(true);
      root.current?.scrollIntoView({ block: 'start' });
    } catch {}
  }, []);
  // links from quizzes open a lesson at a step (#step-3)
  useEffect(() => {
    if (bare) return;
    const open = () => {
      const n = Number(location.hash.match(/^#step-(\d+)$/)?.[1]);
      if (!n || n > steps.length) return;
      seek(starts[n - 1]);
      document.querySelector('.player')?.scrollIntoView({ block: 'start' });
    };
    open();
    addEventListener('hashchange', open);
    return () => removeEventListener('hashchange', open);
  }, []);
  useEffect(() => {
    if (!bare) setVoiceBase(document.querySelector<HTMLElement>('[data-voice]')?.dataset.voice || null);
    return () => audio.current?.pause();
  }, []);
  // a new step (or level) starts its clip; turning voice off or hitting the gate stops it
  useEffect(() => {
    if (!voice || gated) return stopClip();
    if (audio.current?.src !== new URL(clipUrl(), location.href).href) playClip();
  }, [voice, stepIdx, mode, gated]);
  useEffect(() => { if (audio.current) audio.current.playbackRate = speed; }, [speed]);
  useEffect(() => setGain(vol), [vol]);
  // free-preview gate: check each step as it opens; unlock when the learner signs in (or sign-in is unavailable)
  useEffect(() => {
    if (bare) return;
    const [course, slug] = location.pathname.split('/').filter(Boolean);
    const ok = gateAllows(course, `${slug}:${stepIdx}`, !!document.querySelector('[data-free]'));
    setGated(!ok);
    if (!ok) { setPlaying(false); import('../lib/account').then((m) => m.gateCheck()); }
  }, [stepIdx]);
  useEffect(() => {
    if (!gated) return;
    const recheck = () => { if (signedIn() || gateOff()) setGated(false); };
    window.addEventListener('pc-auth', recheck);
    window.addEventListener('focus', recheck);
    return () => { window.removeEventListener('pc-auth', recheck); window.removeEventListener('focus', recheck); };
  }, [gated]);
  useEffect(() => { if (!bare && !gated && pos > 0) startLesson(); }, [pos > 0, gated]);
  useEffect(() => { if (!bare && !gated && stepIdx === steps.length - 1) finishLesson(); }, [stepIdx, gated]);
  useEffect(() => {
    if (bare || !atEnd || cheered.current) return;
    cheered.current = true;
    import('../lib/confetti').then((m) => m.confetti());
    try { if (!signedIn() && !gateOff() && Object.keys(JSON.parse(localStorage.getItem('pc-progress') || '{}').done || {}).length === 1) setJoin(true); } catch {}
  }, [atEnd]);
  useEffect(() => {
    const off = () => { if (signedIn()) setJoin(false); };
    window.addEventListener('pc-auth', off);
    return () => window.removeEventListener('pc-auth', off);
  }, []);
  // autoplay: wait on hidden output, then move to the next frame, then into the next step
  useEffect(() => {
    if (!playing || hidden) return;
    if (atEnd && !up) { setPlaying(false); return; }
    if (f === last && voice && !heard) return; // let the voice finish the step first
    const ms = typeof delay === 'function' ? delay(step, f) : delay;
    const wait = (f < last ? ms : ms * 1.6) / speed;
    const t = setTimeout(() => atEnd ? (setPlaying(false), !up!.last && !join && setCount(UP_SECS)) : (f < last ? setFrameIdx(f + 1) : goStep(stepIdx + 1, true)), wait);
    return () => clearTimeout(t);
  }, [playing, hidden, stepIdx, f, last, delay, speed, atEnd, voice, heard, up]);
  // the countdown to the next lesson: off as soon as the learner goes back, scrolls away or does something else
  useEffect(() => {
    if (count === null) return;
    if (!atEnd) return setCount(null);
    const t = setTimeout(() => {
      if (count > 1) return setCount(count - 1);
      const away = document.hidden || (root.current?.getBoundingClientRect().bottom ?? 0) < innerHeight * 0.4;
      if (away) setCount(null); else openNext(true);
    }, 1000);
    return () => clearTimeout(t);
  }, [count, atEnd]);
  const counting = count !== null;
  useEffect(() => {
    if (!counting) return;
    const stop = (e: Event) => { if (!root.current?.contains(e.target as Node)) setCount(null); };
    document.addEventListener('pointerdown', stop);
    document.addEventListener('focusin', stop);
    return () => { document.removeEventListener('pointerdown', stop); document.removeEventListener('focusin', stop); };
  }, [counting]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') { if (!(atEnd && e.repeat)) next(); } // holding the key stops at the lesson's end
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'Escape') setFocus(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // keep the current step visible in the sideways step strip on phones
  useEffect(() => {
    const ol = stepList.current, b = ol?.children[stepIdx] as HTMLElement | undefined;
    if (ol && b && ol.scrollWidth > ol.clientWidth) ol.scrollTo({ left: b.offsetLeft - ol.offsetLeft - 24, behavior: 'smooth' });
  }, [stepIdx]);
  useEffect(() => { document.body.classList.toggle('pc-focus', focus); }, [focus]);

  // swipe left/right on the canvas to step through frames (phones)
  const touch = useRef<[number, number] | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    // leave sideways swipes alone inside things that scroll sideways (wide diagrams, tables, code)
    for (let n = e.target as HTMLElement | null; n && n !== e.currentTarget; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 4 && getComputedStyle(n).overflowX !== 'visible') { touch.current = null; return; }
    }
    const t = e.touches[0]; touch.current = [t.clientX, t.clientY];
  };
  const onTouchEnd = (e: TouchEvent) => {
    const s = touch.current; touch.current = null;
    if (!s) return;
    const t = e.changedTouches[0], dx = t.clientX - s[0], dy = t.clientY - s[1];
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) dx < 0 ? next() : prev();
  };

  // "Share this step": the image code (src/lib/shareStep.ts) loads only on click
  const shareStep = async () => {
    if (!canvasRef.current || sharing) return;
    setSharing(true); setPlaying(false);
    try {
      const m = await import('../lib/shareStep');
      const parts = location.pathname.split('/').filter(Boolean);
      const course = document.querySelector<HTMLElement>('main')?.dataset.course || 'PapaCode';
      await m.share(canvasRef.current, {
        course, lesson: document.querySelector('h1')?.textContent?.trim() || document.title, step: step.title, n: String(stepIdx + 1),
        takeaway: (mode === 'hinglish' && step.takeawayHi) || step.takeaway, url: `https://papacode.dev/${parts.slice(0, 2).join('/')}/`,
      });
    } finally { setSharing(false); }
  };

  const mine = picked[key];
  const guess = hidden ? (choices ? (
    <div className="guess guess-mc" role="group" aria-label="Predict the output">
      <span><b>{q ? 'What happens next?' : 'Predict:'}</b> {q ? <Inline text={q.ask} /> : `${ask} Pick one.`}</span>
      <div className="guess-choices">
        {choices.list.map((c) => (
          <button key={c} type="button" onClick={() => pick(c)} disabled={!!mine}
            className={mine ? (c === choices.right ? 'right' : c === mine ? 'wrong' : '') : ''}>
            <pre>{c}</pre>
          </button>
        ))}
      </div>
      <div className="guess-foot" aria-live="polite">
        {mine ? <b>{mine === choices.right ? '✓ Right!' : '✗ Not this time'}</b> : <button type="button" className="guess-skip" onClick={show}>Just reveal</button>}
        {score && <span className="guess-score">Predict score: {score.right}/{score.tried}</span>}
      </div>
    </div>
  ) : (
    <div className="guess" role="status">
      <span><b>Predict:</b> {ask} Think first.</span>
      <button type="button" onClick={show}>Reveal</button>
    </div>
  )) : null;

  return (
    <div ref={root} className={`player${focus ? ' focus' : ''}${bare ? ' bare' : ''}`}>
      {!bare && <nav className="steps" aria-label="Steps">
        <div className="steps-title">IN THIS CHAPTER</div>
        <ol ref={stepList}>
          {steps.map((s, i) => (
            <li key={i}>
              <button className={i === stepIdx ? 'active' : i < stepIdx ? 'done' : ''} onClick={() => goStep(i)} aria-current={i === stepIdx ? 'step' : undefined}>
                <span className="num">{i + 1}</span>{s.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>}
      <section className="stage">
        <header className="stage-head">
          <div>
            {!bare && <div className="kicker">STEP {stepIdx + 1} / {steps.length}</div>}
            <h2>{step.title}</h2>
          </div>
          <div className="stage-tools">
            {!bare && <div className="mode" role="group" aria-label="Explanation level">
              {(hasHi ? ['beginner', 'interview', 'hinglish'] : ['beginner', 'interview'] as Mode[]).map((m) => (
                <button key={m} aria-pressed={mode === m} onClick={() => setMode(m as Mode)} lang={m === 'hinglish' ? 'hi-Latn' : undefined}>
                  {LABEL[m as Mode]}
                </button>
              ))}
            </div>}
            {(voiceBase || hold) && <button type="button" style={hold} className={`listen-btn${voice ? ' on' : ''}`} aria-pressed={voice} onClick={listen}
              title={voice ? 'Stop reading the steps aloud' : 'Read each step aloud'}>
              {voice ? '🔊 Listening' : '🔈 Listen'}
            </button>}
            {!bare && <button type="button" className="share-btn" onClick={shareStep} disabled={sharing} title="Save or share an image of this step">
              {sharing ? '…' : '📷 Share'}
            </button>}
            <button type="button" className="focus-btn" aria-pressed={focus} onClick={() => setFocus(!focus)} title="Focus view (Esc to close)">
              {focus ? '✕ Close' : '⤢ Focus'}
            </button>
          </div>
        </header>
        {gated ? (
          <div className="gate-card" role="region" aria-label="Sign in to continue">
            <div className="gate-icon" aria-hidden="true">🎓</div>
            <h3>Save your progress to keep going</h3>
            <p>You've finished the free chapters in this course. A free account (no password) opens every chapter and keeps your progress, streak and scores on all your devices.</p>
            <button type="button" className="gate-btn" onClick={() => import('../lib/account').then((m) => m.openSignIn({ gate: true }))}>Save my progress</button>
            <p className="gate-note">Already have an account? The same button signs you in.</p>
          </div>
        ) : <div className="step-anim" key={stepIdx}>
          {step.explain[mode]?.split('\n\n').map((t, i) => <p key={i} className="explain" lang={mode === 'hinglish' ? 'hi-Latn' : undefined}><Inline text={t} /></p>)}
          <div className="canvas-wrap" ref={canvasRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {render(step, f, guess)}
          </div>
        </div>}
        <div className="controls">
          {f === last && !hidden && !gated && stepIdx < steps.length - 1 && <p className="next-name">Next: {steps[stepIdx + 1].title}</p>}
          <div className="ctl-row">
            <button onClick={prev} disabled={pos === 0} aria-label="Back">◀<span className="lbl"> Back</span></button>
            <button className="play" onClick={togglePlay} aria-label={counting ? 'Stay on this chapter' : playing ? 'Pause' : atEnd ? 'Replay chapter' : 'Play'}>
              {playing || counting ? '❚❚' : atEnd ? '↻' : '▶'}<span className="lbl">{counting ? ' Stay' : playing ? ' Pause' : atEnd ? ' Replay' : ' Play'}</span>
            </button>
            <button className={`next${atEnd && up ? ' go' : ''}`} onClick={next} disabled={gated || (atEnd && !hidden && !up)}>
              {hidden ? 'Reveal' : atEnd && up ? <>{up.last ? 'Finish' : counting ? `Next (${count})` : 'Next chapter'}<span className="lbl"> ▶</span></> : <>Next<span className="lbl">{f === last && stepIdx < steps.length - 1 ? `: ${steps[stepIdx + 1].title}` : ''} ▶</span></>}
            </button>
            <label className="speed" title="Playback speed">
              <span className="sr">Speed</span>
              <select value={speedS} onChange={(e) => setSpeedS(e.target.value)}>
                {SPEEDS.map((s) => <option key={s} value={String(s)}>{s}x</option>)}
              </select>
            </label>
            {(voiceBase || hold) && (
              <span className="voice-vol" style={hold} title="A voice reads each step's explanation aloud. Slide to the left end to mute.">
                <button type="button" onClick={() => changeVol(voice ? 0 : 80)} aria-label={voice ? 'Mute voice' : 'Turn voice on'}>
                  {!voice ? '🔇' : vol < 0.5 ? '🔉' : '🔊'}
                </button>
                <input type="range" min={0} max={100} step={5} value={voiceBase ? +volS : 0} aria-label="Voice volume"
                  onChange={(e) => changeVol(+e.target.value)} />
              </span>
            )}
            {reveal && (
              <button type="button" className="predict-btn" aria-pressed={predict} onClick={() => setPredictS(predict ? 'off' : 'on')}
                title="Pause before each output so you can guess it">
                Predict<span className="lbl"> {predict ? 'on' : 'off'}</span>
              </button>
            )}
          </div>
          <div className="ctl-row scrub">
            <input type="range" min={0} max={total - 1} value={pos} aria-label="Chapter progress" list="pc-step-ticks"
              style={{ '--p': `${(pos / Math.max(1, total - 1)) * 100}%` } as CSSProperties}
              onChange={(e) => seek(+e.target.value)} />
            <datalist id="pc-step-ticks">{starts.map((s) => <option key={s} value={s} />)}</datalist>
            <span className="count">{pos + 1}/{total}</span>
          </div>
        </div>
        {atEnd && !hidden && !gated && up && <div className="up-next">
          <div>
            <div className="kicker">{up.last ? 'COURSE COMPLETE' : up.level ? `UP NEXT · ${up.level.toUpperCase()} STARTS: ${up.part}` : up.part ? `UP NEXT · NEW PART: ${up.part}` : 'UP NEXT'}</div>
            <b>{up.title}</b>
            {(up.practice || up.quiz) && <p>
              Or first: {up.practice && <a href="#practice" onClick={() => { setCount(null); setFocus(false); }}>practise this chapter</a>}
              {up.practice && up.quiz && ' · '}
              {up.quiz && <a href={up.quiz}>quiz on this part</a>}
            </p>}
          </div>
          <a className="up-go" href={up.href} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openNext(); }}>
            {up.last ? 'Back to the course' : 'Start'} →
          </a>
        </div>}
        {join && atEnd && !hidden && <div className="up-next first-join" role="region" aria-label="Save your progress">
          <div>
            <b>First chapter done. Save your progress?</b>
            <p>A free account keeps your place on every device. No password.</p>
          </div>
          <button type="button" className="up-go" onClick={() => import('../lib/account').then((m) => m.openSignIn())}>Sign up free</button>
          <button type="button" className="u" onClick={() => setJoin(false)}>Not now</button>
        </div>}
        {!bare && !gated && step.more && <section className="more" aria-label="In detail">
          <h3>IN DETAIL</h3>
          {step.more.map((m) => <div key={m.h}>
            <h4>{m.h}</h4>
            <p><Inline text={m.t} /></p>
            {m.code && <pre>{m.code}</pre>}
          </div>)}
        </section>}
        {!bare && !gated && <div className={`cards${simple ? ' one' : ''}`}>
          <div className="card takeaway"><h3>TAKEAWAY</h3><p><Inline text={(mode === 'hinglish' && step.takeawayHi) || step.takeaway} /></p></div>
          {simple ? <p className="iq-later">Getting ready for interviews? Switch to <button type="button" className="u" onClick={() => setMode('interview')}>Interview prep</button> to see the interview angle.</p>
          : <div className="card interview">
            <h3>INTERVIEW ANGLE</h3>
            <p className="q"><Inline text={step.interview.q} /></p>
            <p><Inline text={step.interview.a} /></p>
          </div>}
        </div>}
      </section>
    </div>
  );
}
