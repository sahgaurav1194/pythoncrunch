// Git Garden: a tiny model of commits, branches and HEAD, enough to show what merge, rebase,
// reset, revert, cherry-pick and branch do to the graph. Kept apart from the component for tests.
export interface Commit { id: string; parents: string[] }
export interface Repo { commits: Commit[]; refs: Record<string, string>; head: string; detached?: boolean }

const clone = (r: Repo): Repo => ({ commits: r.commits.map((c) => ({ ...c, parents: [...c.parents] })), refs: { ...r.refs }, head: r.head, detached: r.detached });
export const tip = (r: Repo) => (r.detached ? r.head : r.refs[r.head]);
const get = (r: Repo, id: string) => r.commits.find((c) => c.id === id)!;

export function ancestors(r: Repo, id: string): Set<string> {
  const seen = new Set<string>(), stack = [id];
  while (stack.length) { const c = stack.pop()!; if (seen.has(c)) continue; seen.add(c); stack.push(...get(r, c).parents); }
  return seen;
}

function add(r: Repo, id: string, parents: string[]) {
  r.commits.push({ id, parents });
  if (r.detached) r.head = id; else r.refs[r.head] = id;
}

/** Runs one command. Names of new commits are fixed so results are easy to compare. */
export function run(start: Repo, cmd: string): Repo {
  const r = clone(start);
  const [, verb, ...args] = cmd.split(/\s+/);
  const arg = args[args.length - 1];
  const resolve = (x: string) => (x === 'HEAD~1' ? get(r, tip(r)).parents[0] : r.refs[x] ?? x);
  switch (verb) {
    case 'commit': add(r, args.includes('--id') ? args[args.indexOf('--id') + 1] : 'N', [tip(r)]); break;
    case 'branch': r.refs[arg] = tip(r); break;
    case 'checkout':
      if (args[0] === '-b') { r.refs[arg] = tip(r); r.head = arg; r.detached = false; }
      else if (r.refs[arg] !== undefined) { r.head = arg; r.detached = false; }
      else { r.head = resolve(arg); r.detached = true; }
      break;
    case 'merge': {
      const other = r.refs[arg], mine = tip(r);
      if (ancestors(r, mine).has(other)) break; // already up to date
      if (!args.includes('--no-ff') && !args.includes('--squash') && ancestors(r, other).has(mine)) { r.refs[r.head] = other; break; }
      if (args.includes('--squash')) { add(r, 'S', [mine]); break; }
      add(r, 'M', [mine, other]);
      break;
    }
    case 'rebase': {
      const onto = r.refs[arg], base = ancestors(r, onto);
      const mine: string[] = [];
      for (let c = tip(r); !base.has(c); c = get(r, c).parents[0]) mine.unshift(c);
      let parent = onto;
      for (const c of mine) { const id = c + "'"; r.commits.push({ id, parents: [parent] }); parent = id; }
      r.refs[r.head] = parent;
      break;
    }
    case 'reset': r.refs[r.head] = resolve(arg); break;
    case 'revert': add(r, 'R', [tip(r)]); break;
    case 'cherry-pick': add(r, arg + "'", [tip(r)]); break;
  }
  return r;
}

/** What a picture of the repo shows: commits reachable from a branch or HEAD, refs, HEAD. */
export function visible(r: Repo): Repo {
  const keep = new Set<string>();
  for (const id of [...Object.values(r.refs), tip(r)]) ancestors(r, id).forEach((c) => keep.add(c));
  return { ...r, commits: r.commits.filter((c) => keep.has(c.id)) };
}

/** A canonical string, to check that answer pictures differ. */
export const sig = (r: Repo) => { const v = visible(r); return JSON.stringify([v.commits.map((c) => c.id + '<' + c.parents.join(',')).sort(), Object.entries(v.refs).sort(), v.detached ? '@' + v.head : v.head]); };

export interface Round { title: string; start: Repo; cmd: string; wrong: string[]; why: string; lesson: string }
const AB: Commit[] = [{ id: 'A', parents: [] }, { id: 'B', parents: ['A'] }];
const FEAT = [...AB, { id: 'C', parents: ['B'] }, { id: 'D', parents: ['C'] }];
const SPLIT = [...FEAT, { id: 'E', parents: ['B'] }];
const LINE = [...AB, { id: 'C', parents: ['B'] }];

export const ROUNDS: Round[] = [
  { title: 'Merge when main has not moved', start: { commits: FEAT, refs: { main: 'B', feature: 'D' }, head: 'main' }, cmd: 'git merge feature',
    wrong: ['git merge --no-ff feature', 'git merge --squash feature'], lesson: '/dev-tools/merge-vs-rebase/',
    why: 'main is an ancestor of feature, so git just slides the main label forward: a fast-forward. No merge commit.' },
  { title: 'Merge after both moved', start: { commits: SPLIT, refs: { main: 'E', feature: 'D' }, head: 'main' }, cmd: 'git merge feature',
    wrong: ['git merge --squash feature', 'git cherry-pick D'], lesson: '/dev-tools/merge-vs-rebase/',
    why: 'Both branches have new commits, so git makes a merge commit M with two parents: E and D.' },
  { title: 'Rebase the feature', start: { commits: SPLIT, refs: { main: 'E', feature: 'D' }, head: 'feature' }, cmd: 'git rebase main',
    wrong: ['git merge main', 'git reset --hard main'], lesson: '/dev-tools/merge-vs-rebase/',
    why: "Rebase replays C and D on top of E as new commits C' and D' (new ids). History becomes a straight line; the old C and D are left behind." },
  { title: 'Throw away the last commit', start: { commits: LINE, refs: { main: 'C' }, head: 'main' }, cmd: 'git reset --hard HEAD~1',
    wrong: ['git revert HEAD', 'git checkout HEAD~1'], lesson: '/dev-tools/undo-restore-reset-revert/',
    why: 'reset moves the branch label back to B. C is no longer on any branch (it stays in the reflog for a while).' },
  { title: 'Undo safely on a shared branch', start: { commits: LINE, refs: { main: 'C' }, head: 'main' }, cmd: 'git revert HEAD',
    wrong: ['git reset --hard HEAD~1', 'git checkout HEAD~1'], lesson: '/dev-tools/undo-restore-reset-revert/',
    why: 'revert adds a new commit R that undoes C. History only grows, so teammates who pulled C are not broken.' },
  { title: 'Grab one commit', start: { commits: SPLIT, refs: { main: 'E', feature: 'D' }, head: 'main' }, cmd: 'git cherry-pick D',
    wrong: ['git merge feature', 'git merge --squash feature'], lesson: '/dev-tools/merge-vs-rebase/',
    why: "cherry-pick copies just D's change onto main as a new commit D'. C does not come along." },
  { title: 'Start a fix branch', start: { commits: LINE, refs: { main: 'C' }, head: 'main' }, cmd: 'git checkout -b fix',
    wrong: ['git branch fix', 'git commit --id N'], lesson: '/dev-tools/branches-are-pointers/',
    why: 'checkout -b makes a new label at the current commit and moves HEAD to it. git branch makes the label but HEAD stays on main.' },
  { title: 'Look at an old commit', start: { commits: LINE, refs: { main: 'C' }, head: 'main' }, cmd: 'git checkout B',
    wrong: ['git reset --hard B', 'git branch B-copy'], lesson: '/dev-tools/branches-are-pointers/',
    why: 'Checking out a commit (not a branch) gives a detached HEAD: you look at B while main still points at C.' },
];
