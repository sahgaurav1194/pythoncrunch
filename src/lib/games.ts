// Papa Games: short browser games for the topics people find hardest. Pages /games/ and /games/<slug>/.
// Pointer Chase and Join Puzzle read src/generated/games/*.json (scripts/games.py runs their code and SQL for real);
// the other three are plain TypeScript. Best scores live in localStorage 'pc-games'.
export interface Game {
  slug: string;
  title: string;
  course: string;       // course key from src/courses.ts, for the colour and the "Learn it" links
  topic: string;        // what it teaches, one line
  icon: string;         // shown in the card badge
  blurb: string;        // the hook on the card
  how: string[];        // how to play, shown on the game page
  lessons: { href: string; title: string }[];
  max: number;          // best possible score, for "best 9/12"
  unit: string;         // what the score counts
}

export const GAMES: Game[] = [
  {
    slug: 'pointer-chase', title: 'Pointer Chase', course: 'python', icon: '→•', max: 12, unit: 'right',
    topic: 'Python names, objects and aliasing',
    blurb: 'Two names, one list. Predict what really prints, then watch the memory view prove it.',
    how: ['Read the code and pick what the last print shows.', 'The memory view then plays the code, so you see which names share an object.', 'You have 3 hearts. Every wrong pick costs one, and the run ends when they are gone.'],
    lessons: [
      { href: '/python/names-are-labels/', title: 'Names are labels, not boxes' },
      { href: '/python/mutable-vs-immutable/', title: 'Mutable vs immutable' },
      { href: '/python/shallow-vs-deep-copy/', title: 'Shallow vs deep copy' },
      { href: '/python/mutable-default-argument/', title: 'The mutable default argument' },
    ],
  },
  {
    slug: 'join-puzzle', title: 'Join Puzzle', course: 'sql', icon: '⋈', max: 8, unit: 'solved',
    topic: 'SQL INNER, LEFT, RIGHT, FULL, CROSS and self joins',
    blurb: 'Build the result of a JOIN by pairing rows yourself, before the clock runs out.',
    how: ['Tap a row on the left, then its partner on the right, to add that pair to the result.', 'Use “no match (NULL)” when a row should appear with nothing on the other side.', 'Check your answer within 90 seconds. The real SQLite result is shown after each round.'],
    lessons: [
      { href: '/sql/inner-join/', title: 'INNER JOIN' },
      { href: '/sql/left-and-right-join/', title: 'LEFT and RIGHT JOIN' },
      { href: '/sql/full-and-cross-join/', title: 'FULL and CROSS JOIN' },
      { href: '/sql/self-joins/', title: 'Self joins' },
    ],
  },
  {
    slug: 'big-o-race', title: 'Big-O Race', course: 'dsa', icon: 'O(n)', max: 8, unit: 'right bets',
    topic: 'Time complexity: O(1), O(log n), O(n), O(n log n), O(n²), O(2ⁿ)',
    blurb: 'Two snippets, one input size. Bet on the winner, then watch them race as n grows.',
    how: ['Read both snippets and the input size n.', 'Bet on the one that finishes in fewer steps at that n.', 'The race shows the step counts at n = 10, 100, 1,000 and beyond, so you see the curves split.'],
    lessons: [
      { href: '/dsa/big-o-in-practice/', title: 'Big-O in practice' },
      { href: '/dsa/hash-maps-and-sets/', title: 'Hash maps and sets' },
      { href: '/dsa/binary-search/', title: 'Binary search' },
      { href: '/python/big-o-of-list-operations/', title: 'Big-O of list operations' },
    ],
  },
  {
    slug: 'gradient-descent-golf', title: 'Gradient Descent Golf', course: 'machine-learning', icon: '⛳', max: 6, unit: 'holes at par or better',
    topic: 'Gradient descent, learning rate and momentum',
    blurb: 'Pick a learning rate and roll the ball into the valley. Too small stalls, too big flies off.',
    how: ['Each shot runs 12 gradient descent steps: x ← x − learning rate × slope.', 'Get the ball into the flag zone at the lowest point. The ball stays where it stops.', 'Later holes add bumps and a momentum dial. Finish each hole at par or better.'],
    lessons: [
      { href: '/machine-learning/gradient-descent-animated/', title: 'Gradient descent, animated' },
      { href: '/machine-learning/derivatives-and-gradients/', title: 'Derivatives and gradients' },
      { href: '/machine-learning/optimizers-sgd-adam/', title: 'Optimizers: SGD to Adam' },
    ],
  },
  {
    slug: 'scale-the-system', title: 'Scale the System', course: 'system-design', icon: '⇶', max: 6, unit: 'levels passed on the first launch',
    topic: 'Load balancers, caches, CDNs, replicas and queues',
    blurb: 'Traffic grows every level. Add the right parts before your server melts, and stay on budget.',
    how: ['Read the traffic for the level, then add parts to the design.', 'Press Launch to send the traffic through. Every box shows how loaded it is.', 'Pass when nothing is over 100% and the bill is within budget.'],
    lessons: [
      { href: '/system-design/vertical-vs-horizontal-scaling/', title: 'Vertical vs horizontal scaling' },
      { href: '/system-design/load-balancers/', title: 'Load balancers' },
      { href: '/system-design/dns-and-cdns/', title: 'DNS and CDNs' },
      { href: '/system-design/replication/', title: 'Replication' },
      { href: '/system-design/message-queues/', title: 'Message queues' },
    ],
  },
];

export const game = (slug: string) => GAMES.find((g) => g.slug === slug)!;

export type Best = Record<string, { best: number; max: number; at: string }>;

export function bestScores(): Best {
  try { return JSON.parse(localStorage.getItem('pc-games') || '{}'); } catch { return {}; }
}

/** Saves a finished run; returns true when it beats the stored best. */
export function saveScore(slug: string, score: number, max: number): boolean {
  const all = bestScores();
  const prev = all[slug]?.best ?? -1;
  if (score <= prev) return false;
  all[slug] = { best: score, max, at: new Date().toISOString().slice(0, 10) };
  try { localStorage.setItem('pc-games', JSON.stringify(all)); } catch {}
  return true;
}
