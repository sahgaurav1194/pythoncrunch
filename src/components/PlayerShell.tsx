// Shared lesson chrome for every player: step list, level toggle, controls, Takeaway and Interview cards.
// The course-specific canvas comes from `render`. The shell owns:
// - autoplay through the whole lesson (Play keeps going into the next step) at 0.5x-2x speed
// - a lesson-wide progress slider (ticks mark where each step starts)
// - "predict the output": frames where `reveal` is true hide their new output until the learner taps Reveal
// - a short slide-in when the step changes, swipe left/right on phones, a focus (full screen) view
// - confetti when the last frame of the last step is reached
// - the free-preview gate: after 5 steps of a course, sign up / sign in to go on (src/lib/gate.ts)
// - voice narration (lessons with clips from scripts/voice.py): a volume slider (lowest = mute, the default;
//   pc-voice-vol) reads each step's explanation aloud; autoplay waits for the clip before the next step.
//   Volume goes through a Web Audio gain node, because iPhones ignore <audio>.volume.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type TouchEvent } from 'react';
import Inline from './Inline';
import { finishLesson, visitLesson } from '../lib/progress';
import { FREE_STEPS, gateAllows, gateOff, signedIn } from '../lib/gate';
import type { StepText } from './course-types';

type Mode = 'beginner' | 'interview' | 'hinglish';
const LABEL: Record<Mode, string> = { beginner: 'Beginner', interview: 'Interview prep', hinglish: 'Hinglish' };
const SPEEDS = [0.5, 1, 1.5, 2];

function useStored<T extends string>(key: string, ok: (v: string) => boolean, fallback: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(fallback);
  useEffect(() => { const s = localStorage.getItem(key); if (s !== null && ok(s)) setV(s as T); }, []);
  return [v, (x: T) => { setV(x); try { localStorage.setItem(key, x); } catch {} }];
}

export default function PlayerShell<S extends StepText>({ steps, frames, render, reveal, delay = 1400, bare = false }: {
  steps: S[];
  frames: (s: S) => number;
  /** Draws the canvas. `guess` is non-null while the frame's new output is hidden: show it in place of that output. */
  render: (s: S, frame: number, guess: ReactNode | null) => ReactNode;
  /** True when frame `f` of step `s` prints or returns something worth predicting. */
  reveal?: (s: S, f: number) => boolean;
  delay?: number;
  /** One step with no lesson around it (the visualizer): no step list, level toggle, share, cards or progress tracking. */
  bare?: boolean;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [picked, setMode] = useStored<Mode>('pc-mode', (v) => v in LABEL, 'beginner');
  // Hinglish (src/lib/hinglish.ts) only on lessons that have it; elsewhere that choice reads as Beginner
  const hasHi = !!steps[0]?.explain.hinglish;
  const mode: Mode = picked === 'hinglish' && !hasHi ? 'beginner' : picked;
  const [speedS, setSpeedS] = useStored<string>('pc-speed', (v) => SPEEDS.includes(+v), '1');
  const [predictS, setPredictS] = useStored<string>('pc-predict', (v) => v === 'on' || v === 'off', 'on');
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState<Set<string>>(() => new Set());
  const [focus, setFocus] = useState(false);
  const cheered = useRef(false);
  const stepList = useRef<HTMLOListElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [gated, setGated] = useState(false);
  const speed = +speedS, predict = predictS === 'on';
  // narration: one <audio> reused for every clip, so a phone unlocks it once on the first tap
  const [voiceBase, setVoiceBase] = useState<string | null>(null);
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
  const hidden = predict && !!reveal?.(step, f) && !shown.has(key);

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
    a.play().catch(() => setHeard(true));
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
    if (n === 0) stopClip();
    else if (!was && voiceBase && !gated) playClip(n / 100);
  };
  const show = () => setShown((s) => new Set(s).add(key));
  const goStep = (i: number, keepPlaying = false) => { setStepIdx(i); setFrameIdx(0); if (!keepPlaying) setPlaying(false); };
  const next = () => {
    if (gated) return;
    if (hidden) return show();
    if (f < last) setFrameIdx(f + 1);
    else if (stepIdx < steps.length - 1) goStep(stepIdx + 1);
  };
  const prev = () => (f > 0 ? setFrameIdx(f - 1) : stepIdx > 0 && (setStepIdx(stepIdx - 1), setFrameIdx(counts[stepIdx - 1] - 1), setPlaying(false)));
  const seek = (p: number) => {
    let i = steps.length - 1;
    while (i > 0 && starts[i] > p) i--;
    setPlaying(false); setStepIdx(i); setFrameIdx(p - starts[i]);
  };
  const togglePlay = () => {
    if (playing) { audio.current?.pause(); return setPlaying(false); }
    if (gated) return;
    if (atEnd) { setStepIdx(0); setFrameIdx(0); }
    else if (voice && !heard) audio.current?.play().catch(() => setHeard(true));
    else if (voice && stepIdx === 0 && f === 0) playClip();
    setPlaying(true);
  };

  useEffect(() => { if (!bare) visitLesson(); }, []);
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
    const ok = gateAllows(course, `${slug}:${stepIdx}`);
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
  useEffect(() => { if (!bare && !gated && stepIdx === steps.length - 1) finishLesson(); }, [stepIdx, gated]);
  useEffect(() => {
    if (bare || !atEnd || cheered.current) return;
    cheered.current = true;
    import('../lib/confetti').then((m) => m.confetti());
  }, [atEnd]);
  // autoplay: wait on hidden output, then move to the next frame, then into the next step
  useEffect(() => {
    if (!playing || hidden) return;
    if (atEnd) { setPlaying(false); return; }
    if (f === last && voice && !heard) return; // let Papa finish the step first
    const wait = (f < last ? delay : delay * 1.6) / speed;
    const t = setTimeout(() => (f < last ? setFrameIdx(f + 1) : goStep(stepIdx + 1, true)), wait);
    return () => clearTimeout(t);
  }, [playing, hidden, stepIdx, f, last, delay, speed, atEnd, voice, heard]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') next();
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
      const course = document.querySelector('.brand b')?.textContent?.trim() || 'PapaCode';
      await m.share(canvasRef.current, {
        course, lesson: document.querySelector('h1')?.textContent?.trim() || document.title, step: step.title, n: String(stepIdx + 1),
        takeaway: (mode === 'hinglish' && step.takeawayHi) || step.takeaway, url: `https://papacode.dev/${parts.slice(0, 2).join('/')}/`,
      });
    } finally { setSharing(false); }
  };

  const guess = hidden ? (
    <div className="guess" role="status">
      <span><b>Predict:</b> what will this show? Think first.</span>
      <button type="button" onClick={show}>Reveal</button>
    </div>
  ) : null;

  return (
    <div className={`player${focus ? ' focus' : ''}${bare ? ' bare' : ''}`}>
      {!bare && <nav className="steps" aria-label="Steps">
        <div className="steps-title">IN THIS LESSON</div>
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
            <h3>You've watched your {FREE_STEPS} free steps</h3>
            <p>Sign up free, or sign in if you already have an account, to keep learning. Your progress, streak and scores are saved to your account on every device.</p>
            <button type="button" className="gate-btn" onClick={() => import('../lib/account').then((m) => m.openSignIn())}>Sign up / Sign in</button>
            <p className="gate-note">Steps you've already watched stay open: use ◀ Back or the step list.</p>
          </div>
        ) : <div className="step-anim" key={stepIdx}>
          {step.explain[mode] && <p className="explain" lang={mode === 'hinglish' ? 'hi-Latn' : undefined}><Inline text={step.explain[mode]!} /></p>}
          <div className="canvas-wrap" ref={canvasRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {render(step, f, guess)}
          </div>
        </div>}
        <div className="controls">
          <div className="ctl-row">
            <button onClick={prev} disabled={pos === 0} aria-label="Back">◀<span className="lbl"> Back</span></button>
            <button className="play" onClick={togglePlay} aria-label={playing ? 'Pause' : atEnd ? 'Replay lesson' : 'Play'}>
              {playing ? '❚❚' : atEnd ? '↻' : '▶'}<span className="lbl">{playing ? ' Pause' : atEnd ? ' Replay' : ' Play'}</span>
            </button>
            <button className="next" onClick={next} disabled={gated || (atEnd && !hidden)}>
              {hidden ? 'Reveal' : <>Next<span className="lbl"> ▶</span></>}
            </button>
            <label className="speed" title="Playback speed">
              <span className="sr">Speed</span>
              <select value={speedS} onChange={(e) => setSpeedS(e.target.value)}>
                {SPEEDS.map((s) => <option key={s} value={String(s)}>{s}x</option>)}
              </select>
            </label>
            {voiceBase && (
              <span className="voice-vol" title="A voice reads each step's explanation aloud. Slide to the left end to mute.">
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
            <input type="range" min={0} max={total - 1} value={pos} aria-label="Lesson progress" list="pc-step-ticks"
              style={{ '--p': `${(pos / Math.max(1, total - 1)) * 100}%` } as CSSProperties}
              onChange={(e) => seek(+e.target.value)} />
            <datalist id="pc-step-ticks">{starts.map((s) => <option key={s} value={s} />)}</datalist>
            <span className="count">{pos + 1}/{total}</span>
          </div>
        </div>
        {!bare && !gated && <div className="cards">
          <div className="card takeaway"><h3>TAKEAWAY</h3><p><Inline text={(mode === 'hinglish' && step.takeawayHi) || step.takeaway} /></p></div>
          <div className="card interview">
            <h3>INTERVIEW ANGLE</h3>
            <p className="q"><Inline text={step.interview.q} /></p>
            <p><Inline text={step.interview.a} /></p>
          </div>
        </div>}
      </section>
    </div>
  );
}
