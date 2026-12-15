// Small pieces shared by the Papa Games islands: the score bar, the end screen and a seeded shuffle.
import { useEffect, useState, type ReactNode } from 'react';
import { bestScores, saveScore } from '../../lib/games';

export function Hud({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="game-hud" aria-live="polite">
      {items.map(([k, v]) => <span key={k} className="pill"><small>{k}</small> {v}</span>)}
    </div>
  );
}

export function GameOver({ slug, score, max, unit, title, onReplay, children }: {
  slug: string; score: number; max: number; unit: string; title?: string; onReplay: () => void; children?: ReactNode;
}) {
  const [best, setBest] = useState<{ best: number; record: boolean } | null>(null);
  useEffect(() => {
    const prev = bestScores()[slug]?.best ?? 0;
    const record = saveScore(slug, score, max);
    setBest({ best: Math.max(prev, score), record });
    if (score > 0 && (record || score === max)) import('../../lib/confetti').then((m) => m.confetti());
  }, []);
  return (
    <div className="game-over" role="status">
      <h2>{title ?? (score === max ? 'Perfect run!' : score >= max * 0.6 ? 'Nice work!' : 'Good try!')}</h2>
      <p className="game-score"><b>{score}</b> / {max} {unit}</p>
      {best && <p>{best.record ? '★ New best score.' : `Your best: ${best.best} / ${max}.`}</p>}
      {children}
      <div className="game-actions">
        <button type="button" className="game-btn primary" onClick={onReplay}>Play again</button>
        <a className="game-btn" href="/games/">All games</a>
      </div>
    </div>
  );
}

/** A stable shuffle of 0..n-1 for a given seed, so choices don't always sit in the same place. */
export function order(n: number, seed: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = (seed * 2654435761) >>> 0 || 1;
  for (let i = n - 1; i > 0; i--) {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
