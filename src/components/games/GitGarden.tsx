// Git Garden: see a commit graph and a git command, then pick the picture of what the repo looks like
// after it. The right picture and the two look-alikes (from commands people mix up) come from the
// small git model in src/lib/git.ts.
import { useMemo, useState } from 'react';
import { ROUNDS, run, visible, type Repo } from '../../lib/git';
import { GameOver, Hud, order } from './GameBits';
import { game } from '../../lib/games';

const G = game('git-garden');
const DX = 62, DY = 58, PX = 28, PY = 40;

function Graph({ repo, label }: { repo: Repo; label: string }) {
  const v = visible(repo);
  const by = new Map(v.commits.map((c) => [c.id, c]));
  const gen = new Map<string, number>();
  const g = (id: string): number => { if (!gen.has(id)) gen.set(id, Math.max(-1, ...by.get(id)!.parents.filter((p) => by.has(p)).map(g)) + 1); return gen.get(id)!; };
  v.commits.forEach((c) => g(c.id));
  const refs = Object.keys(v.refs).sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : a.localeCompare(b)));
  const lane = new Map<string, number>();
  let lanes = 0;
  const claim = (start: string) => {
    let used = false;
    for (let c: string | undefined = start; c && !lane.has(c); c = by.get(c)?.parents[0]) { lane.set(c, lanes); used = true; }
    if (used) lanes++;
  };
  refs.forEach((r) => claim(v.refs[r]));
  if (v.detached) claim(v.head);
  v.commits.forEach((c) => { if (!lane.has(c.id)) claim(c.id); });
  const maxGen = Math.max(...gen.values());
  const tagsOf = (id: string) => refs.filter((r) => v.refs[r] === id).length + (v.detached && v.head === id ? 1 : 0);
  const top = PY + 13 * Math.max(0, ...v.commits.filter((c) => lane.get(c.id) === 0).map((c) => tagsOf(c.id) - 1));
  const W = PX * 2 + maxGen * DX + 40, H = top + Math.max(1, lanes) * DY;
  const pos = (id: string) => ({ x: PX + gen.get(id)! * DX, y: top + lane.get(id)! * DY });
  const tags = (id: string) => [...refs.filter((r) => v.refs[r] === id).map((r) => (!v.detached && v.head === r ? `HEAD→${r}` : r)), ...(v.detached && v.head === id ? ['HEAD'] : [])];
  return (
    <svg className="gg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: commits ${v.commits.map((c) => c.id + (c.parents.length ? ' after ' + c.parents.join(' and ') : '')).join(', ')}; ${refs.map((r) => `${r} at ${v.refs[r]}`).join(', ')}; HEAD ${v.detached ? 'detached at ' + v.head : 'on ' + v.head}.`}>
      {v.commits.flatMap((c) => c.parents.filter((p) => by.has(p)).map((p) => {
        const a = pos(c.id), b = pos(p);
        return <path key={c.id + p} d={a.y === b.y ? `M${b.x},${b.y}L${a.x},${a.y}` : `M${b.x},${b.y}C${b.x + DX / 2},${b.y} ${a.x - DX / 2},${a.y} ${a.x},${a.y}`} className="gg-edge" />;
      }))}
      {v.commits.map((c) => {
        const p = pos(c.id), t = tags(c.id);
        return (
          <g key={c.id} transform={`translate(${p.x},${p.y})`}>
            <circle r="15" className={`gg-c${c.parents.length > 1 ? ' merge' : ''}${c.id.includes("'") || ['M', 'R', 'S', 'N'].includes(c.id) ? ' new' : ''}`} />
            <text y="5" textAnchor="middle" className="gg-id">{c.id}</text>
            {t.map((x, k) => <text key={x} y={-22 - k * 13} textAnchor="middle" className={`gg-tag${x.startsWith('HEAD') ? ' head' : ''}`}>{x}</text>)}
          </g>
        );
      })}
    </svg>
  );
}

export default function GitGarden() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const R = ROUNDS[i];
  const cmds = [R.cmd, ...R.wrong];
  const results = useMemo(() => cmds.map((c) => run(R.start, c)), [i]);
  const o = useMemo(() => order(3, i + 17), [i]);

  const choose = (slot: number) => { if (pick !== null) return; setPick(slot); if (o[slot] === 0) setScore((s) => s + 1); };
  const next = () => { if (i === ROUNDS.length - 1) { setOver(true); return; } setI(i + 1); setPick(null); };
  const replay = () => { setI(0); setPick(null); setScore(0); setOver(false); };
  if (over) return <GameOver slug={G.slug} score={score} max={ROUNDS.length} unit={G.unit} onReplay={replay} />;

  return (
    <div className="game">
      <Hud items={[['ROUND', `${i + 1} / ${ROUNDS.length}`], ['SCORE', score]]} />
      <h2 className="game-title">{R.title}</h2>
      <div className="gg-start">
        <div><div className="pane-title">BEFORE</div><Graph repo={R.start} label="Before" /></div>
        <pre className="cmp-code gg-cmd"><code>$ {R.cmd.replace(/ --id N$/, '')}</code></pre>
      </div>
      <p className="game-tip">Which picture shows the repo after this command? Circles are commits (arrows run from parent to child), labels are branches, <b>HEAD</b> is where you are.</p>
      <div className="gg-opts">
        {o.map((c, slot) => (
          <button key={slot} type="button" disabled={pick !== null} onClick={() => choose(slot)}
            className={`gg-opt${pick === null ? '' : c === 0 ? ' right' : pick === slot ? ' wrong' : ''}`} aria-label={`Picture ${'ABC'[slot]}`}>
            <span className="pane-title">{'ABC'[slot]}{pick !== null && <> · <code>{cmds[c].replace(/ --id N$/, '')}</code></>}</span>
            <Graph repo={results[c]} label={`Picture ${'ABC'[slot]}`} />
          </button>
        ))}
      </div>
      {pick !== null && (
        <>
          <div className={`game-verdict ${o[pick] === 0 ? 'ok' : 'bad'}`} role="status">
            <b>{o[pick] === 0 ? '✓ Right!' : `✗ It's picture ${'ABC'[o.indexOf(0)]}.`} The other pictures are what the look-alike commands do.</b>
            <span>{R.why}</span>
            <a className="u" href={R.lesson}>Watch the chapter →</a>
          </div>
          <div className="game-actions"><button type="button" className="game-btn primary" onClick={next} autoFocus>{i === ROUNDS.length - 1 ? 'Finish' : 'Next round →'}</button></div>
        </>
      )}
    </div>
  );
}
