// Scale the System: add servers, a load balancer, cache, CDN, queue and read replicas until each
// level's traffic fits and the bill fits the budget. Model in src/lib/scale.ts.
import { useEffect, useState, type ReactNode } from 'react';
import { CAP, COST, LEVELS, MAX, START, cost, simulate, verdict, type Design } from '../../lib/scale';
import { GameOver, Hud, reduced } from './GameBits';
import { game } from '../../lib/games';

const G = game('scale-the-system');
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

function Box({ name, on, load, note, cost: c, children, onToggle, flow }: {
  name: string; on: boolean; load?: number; note?: string; cost?: number; children?: ReactNode; onToggle?: () => void; flow: boolean;
}) {
  const pct = load === undefined || !Number.isFinite(load) ? null : Math.round(load * 100);
  const cls = !on ? 'off' : pct === null ? '' : pct > 100 ? 'hot' : pct > 80 ? 'warm' : 'cool';
  return (
    <div className={`st-box ${cls}${flow && on ? ' flow' : ''}`}>
      <div className="st-name">{name}</div>
      {on && pct !== null && (
        <div className="st-load" title={`${pct}% loaded`}><div style={{ width: `${Math.min(pct, 100)}%` }} /><span>{pct > 999 ? '999+' : pct}%</span></div>
      )}
      {on && note && <div className="st-note">{note}</div>}
      {children}
      {onToggle && <button type="button" className="st-toggle" onClick={onToggle} aria-pressed={on}>{on ? `Remove ($${c})` : `+ Add ($${c})`}</button>}
    </div>
  );
}

export default function ScaleSystem() {
  const [lv, setLv] = useState(0);
  const [d, setD] = useState<Design>(START);
  const [tries, setTries] = useState(0);
  const [score, setScore] = useState(0);
  const [launch, setLaunch] = useState<null | { ok: boolean; problems: string[] }>(null);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const L = LEVELS[lv];
  const s = simulate(d, L);
  const bill = cost(d);
  const set = (p: Partial<Design>) => { setD({ ...d, ...p }); setLaunch(null); };

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => {
      const v = verdict(d, L);
      setRunning(false);
      setLaunch(v);
      if (v.ok && tries === 1) setScore((x) => x + 1);
    }, reduced() ? 0 : 1400);
    return () => clearTimeout(t);
  }, [running]);

  const go = () => { setTries((t) => t + 1); setLaunch(null); setRunning(true); };
  const next = () => {
    if (lv === LEVELS.length - 1) { setOver(true); return; }
    setLv(lv + 1); setTries(0); setLaunch(null);
  };
  const replay = () => { setLv(0); setD(START); setTries(0); setScore(0); setLaunch(null); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={LEVELS.length} unit={G.unit} onReplay={replay} title="Your system survived!" />;

  const shown = !!launch || running;
  const flow = running;
  return (
    <div className="game">
      <Hud items={[['LEVEL', `${lv + 1} / ${LEVELS.length}`], ['FIRST-TRY PASSES', score], ['BILL', <span className={bill > L.budget ? 'game-warn' : ''}>${bill} / ${L.budget}</span>]]} />
      <h2 className="game-title">{L.name}</h2>
      <p className="game-tip">{L.story}</p>
      <div className="st-traffic">
        <span className="pill">reads {fmt(L.reads)}/s</span>
        <span className="pill">writes {L.writePeak > L.writes ? `${fmt(L.writePeak)}/s peak, ${fmt(L.writes)} avg` : `${fmt(L.writes)}/s`}</span>
        <span className="pill">static files {fmt(L.statics)}/s</span>
        <span className="pill">cache hit rate {Math.round(L.hit * 100)}%</span>
        {L.failOne && <span className="pill game-warn">⚠ one server will crash</span>}
      </div>
      <div className={`st-flow${flow ? ' running' : ''}`} aria-label="Your design, from users to the database">
        <div className="st-col">
          <div className="st-box users"><div className="st-name">👥 Users</div><div className="st-note">{fmt(L.reads + L.writePeak + L.statics)} req/s</div></div>
        </div>
        <span className="st-arrow" aria-hidden="true">→</span>
        <div className="st-col">
          <Box name="CDN" on={d.cdn} cost={COST.cdn} onToggle={() => set({ cdn: !d.cdn })} flow={flow} note={d.cdn ? `serves ~${fmt(L.statics * 0.98)}/s static` : undefined} />
          <Box name="Load balancer" on={d.lb} cost={COST.lb} onToggle={() => set({ lb: !d.lb })} flow={flow} />
        </div>
        <span className="st-arrow" aria-hidden="true">→</span>
        <div className="st-col">
          <Box name={`App servers ×${d.servers}`} on load={shown ? s.app : undefined} flow={flow}
            note={`${CAP.server} req/s each · $${COST.server} each${d.servers > 1 && !d.lb ? ' · no LB: only 1 gets traffic' : ''}`}>
            <div className="st-step">
              <button type="button" onClick={() => set({ servers: Math.max(1, d.servers - 1) })} disabled={d.servers <= 1} aria-label="One server fewer">−</button>
              <span aria-hidden="true">{'▮'.repeat(d.servers)}</span>
              <button type="button" onClick={() => set({ servers: Math.min(MAX.servers, d.servers + 1) })} disabled={d.servers >= MAX.servers} aria-label="One more server">+</button>
            </div>
          </Box>
        </div>
        <span className="st-arrow" aria-hidden="true">→</span>
        <div className="st-col">
          <Box name="Cache" on={d.cache} cost={COST.cache} onToggle={() => set({ cache: !d.cache })} load={shown && d.cache ? s.cache : undefined} flow={flow}
            note={d.cache ? `catches ${Math.round(L.hit * 100)}% of reads` : undefined} />
          <Box name="Queue" on={d.queue} cost={COST.queue} onToggle={() => set({ queue: !d.queue })} flow={flow} note={d.queue ? 'writes drain at the average rate' : undefined} />
        </div>
        <span className="st-arrow" aria-hidden="true">→</span>
        <div className="st-col">
          <Box name="Database (primary)" on load={shown ? s.primary : undefined} flow={flow} note={`${CAP.db} ops/s · all writes`} />
          <Box name={`Read replicas ×${d.replicas}`} on={d.replicas > 0} load={shown && d.replicas ? s.replica : undefined} flow={flow} note={d.replicas ? `${CAP.db} reads/s each` : undefined}>
            <div className="st-step">
              <button type="button" onClick={() => set({ replicas: Math.max(0, d.replicas - 1) })} disabled={!d.replicas} aria-label="One replica fewer">−</button>
              <span>${COST.replica} each</span>
              <button type="button" onClick={() => set({ replicas: Math.min(MAX.replicas, d.replicas + 1) })} disabled={d.replicas >= MAX.replicas} aria-label="One more replica">+</button>
            </div>
          </Box>
        </div>
      </div>
      {launch && (
        <div className={`game-verdict ${launch.ok ? 'ok' : 'bad'}`} role="status">
          <b>{launch.ok ? `✓ It held! $${bill} a month, within the $${L.budget} budget.` : '💥 Something broke:'}</b>
          {launch.ok ? <span>{L.learn}</span> : <ul>{launch.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          {launch.ok && <a className="u" href={L.lesson}>Watch the chapter →</a>}
        </div>
      )}
      <div className="game-actions">
        {!launch?.ok && <button type="button" className="game-btn primary" onClick={go} disabled={running}>{running ? 'Sending traffic…' : '🚀 Launch'}</button>}
        {launch?.ok && <button type="button" className="game-btn primary" onClick={next} autoFocus>{lv === LEVELS.length - 1 ? 'Finish' : 'Next level →'}</button>}
      </div>
    </div>
  );
}
