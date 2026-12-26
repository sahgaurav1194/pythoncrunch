// Papa Games: short browser games for the topics people find hardest. Pages /games/ and /games/<slug>/.
// Games whose answers come from real code (Python, SQL, pandas) read src/generated/games/*.json, built by
// scripts/games.py; the rest are plain TypeScript in src/lib/. Best scores live in localStorage 'pc-games'.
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
    slug: 'scope-escape', title: 'Scope Escape', course: 'python', icon: 'LEGB', max: 12, unit: 'right',
    topic: 'Python scope: LEGB, global, nonlocal, closures and late binding',
    blurb: 'Which x does Python see? Predict the print, then watch the frames and closures in memory.',
    how: ['Read the code and pick what the last print shows.', 'The memory view then plays the code, with every function frame and the names it holds.', 'You have 3 hearts. Every wrong pick costs one.'],
    lessons: [
      { href: '/python/legb-scope/', title: 'LEGB scope' },
      { href: '/python/closures/', title: 'Closures' },
      { href: '/python/late-binding-closures/', title: 'Late-binding closures' },
      { href: '/python/class-vs-instance-attributes/', title: 'Class vs instance attributes' },
    ],
  },
  {
    slug: 'print-order', title: 'Print Order', course: 'python', icon: '1·2·3', max: 9, unit: 'in the right order',
    topic: 'When code really runs: generators, finally, decorators, with, asyncio',
    blurb: 'Lazy generators, finally, decorators, async tasks: tap the lines in the order they really print.',
    how: ['Read the code. Every line it prints is shown, shuffled.', 'Tap them in the order Python prints them. Undo if you change your mind.', 'Each order was recorded by running the code for real.'],
    lessons: [
      { href: '/python/generators-and-yield/', title: 'Generators and yield' },
      { href: '/python/try-except-else-finally/', title: 'try / except / else / finally' },
      { href: '/python/decorators-from-scratch/', title: 'Decorators from scratch' },
      { href: '/python/asyncio-event-loop/', title: 'The asyncio event loop' },
    ],
  },
  {
    slug: 'collision-course', title: 'Collision Course', course: 'python', icon: '#', max: 8, unit: 'right',
    topic: 'Hash tables: collisions, linear probing and why dicts resize',
    blurb: 'Two keys, one slot. Place keys in a hash table and count how far a lookup has to walk.',
    how: ['Each key has a (made-up) hash. Its home slot is hash % 8.', 'If the home slot is taken, the key moves to the next free one, wrapping round. Tap where it lands.', 'For lookups, count how many slots get checked before the key (or an empty slot) is found.'],
    lessons: [
      { href: '/python/dicts-are-hash-tables/', title: 'Dicts are hash tables' },
      { href: '/python/dict-and-set-internals/', title: 'Dict and set internals' },
      { href: '/dsa/hash-maps-and-sets/', title: 'Hash maps and sets' },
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
    slug: 'rank-rumble', title: 'Rank Rumble', course: 'sql', icon: 'OVER', max: 8, unit: 'right',
    topic: 'SQL window functions: RANK, DENSE_RANK, ROW_NUMBER, PARTITION BY, running totals, LAG',
    blurb: 'Three columns, one query. Spot which one RANK, DENSE_RANK or a running SUM really returns.',
    how: ['Read the window function in the query.', 'Three candidate columns sit next to the table. Pick the one the query returns.', 'The other two are what look-alike queries return, so you learn those too. All three come from SQLite.'],
    lessons: [
      { href: '/sql/row-number-rank-dense-rank/', title: 'ROW_NUMBER, RANK, DENSE_RANK' },
      { href: '/sql/over-and-partition-by/', title: 'OVER and PARTITION BY' },
      { href: '/sql/running-totals-and-frames/', title: 'Running totals and frames' },
      { href: '/sql/lag-and-lead/', title: 'LAG and LEAD' },
    ],
  },
  {
    slug: 'pandas-shapes', title: 'Pandas Shape Shifter', course: 'pandas', icon: '▦', max: 12, unit: 'right',
    topic: 'pandas: groupby size vs count, merge shapes, transform, pivot, melt, concat',
    blurb: 'size or count? How many rows after a merge? Predict what pandas prints, recorded from real pandas.',
    how: ['Two small DataFrames sit on top: sales and shops.', 'Read the line of pandas and pick what it prints.', 'Every answer was recorded by running real pandas. You have 3 hearts.'],
    lessons: [
      { href: '/pandas/groupby-and-agg/', title: 'groupby and agg' },
      { href: '/pandas/merge-and-join/', title: 'merge and join' },
      { href: '/pandas/pivot-table-and-melt/', title: 'pivot_table and melt' },
      { href: '/pandas/concat/', title: 'concat' },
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
    slug: 'heap-hop', title: 'Heap Hop', course: 'dsa', icon: '△', max: 8, unit: 'right spots',
    topic: 'Binary heaps: push with sift-up, pop with sift-down',
    blurb: 'Push and pop on a min-heap. Tap the spot where the value comes to rest.',
    how: ['The heap is drawn as a tree, with its array index under each node.', 'For push, the value starts in the dashed spot and sifts up. For pop, the last item jumps to the root and sifts down.', 'Tap where the moving value stops.'],
    lessons: [
      { href: '/dsa/heaps-and-top-k/', title: 'Heaps and top-k' },
      { href: '/dsa/big-o-in-practice/', title: 'Big-O in practice' },
    ],
  },
  {
    slug: 'coin-court', title: 'Coin Court', course: 'statistics', icon: '🪙', max: 7, unit: 'right verdicts',
    topic: 'Hypothesis tests and p-values: sample size, α, multiple testing, effect size',
    blurb: 'Is the coin rigged? Rule on the evidence, then see the exact p-value and why 7/10 is not 70/100.',
    how: ['Each case is a coin and its flips.', 'Decide: reject "the coin is fair" at the given α, or not enough evidence.', 'The exact binomial p-value and the fair-coin distribution then show how surprising the result is.'],
    lessons: [
      { href: '/statistics/hypothesis-tests-and-p-values/', title: 'Hypothesis tests and p-values' },
      { href: '/statistics/power-and-sample-size/', title: 'Power and sample size' },
      { href: '/statistics/multiple-testing/', title: 'Multiple testing' },
      { href: '/statistics/explain-a-p-value-to-a-manager/', title: 'Explain a p-value to a manager' },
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
    slug: 'bias-variance', title: 'Bias-Variance Dial', course: 'machine-learning', icon: '〰', max: 6, unit: 'good calls',
    topic: 'Underfitting, overfitting and the bias-variance trade-off',
    blurb: 'Turn the polynomial degree, judging only the training dots. Then new data shows if you overfit.',
    how: ['Move the degree slider. The curve fits the training dots, and training error falls as you go up.', 'Lock in the degree you think will do best on new data.', 'Hidden test dots, the true curve and an error chart then show how it really did.'],
    lessons: [
      { href: '/machine-learning/bias-vs-variance/', title: 'Bias vs variance' },
      { href: '/machine-learning/regularization-l1-l2/', title: 'Regularization: L1 and L2' },
    ],
  },
  {
    slug: 'threshold-tuner', title: 'Threshold Tuner', course: 'machine-learning', icon: '⊣', max: 5, unit: 'best thresholds',
    topic: 'Precision, recall, F1, accuracy and cost-based thresholds',
    blurb: 'One model, five goals. Slide the threshold to catch every case, or avoid every false alarm, or cut cost.',
    how: ['Each dot is a case the model scored. Circles are really positive, squares negative.', 'Slide the threshold: everything at or above it is flagged. The confusion matrix updates as you go.', 'Lock in the best threshold for the goal. Precision, recall and F1 are shown after.'],
    lessons: [
      { href: '/machine-learning/accuracy-precision-recall-f1/', title: 'Accuracy, precision, recall, F1' },
      { href: '/machine-learning/pick-a-metric-for-the-problem/', title: 'Pick a metric for the problem' },
      { href: '/machine-learning/roc-and-auc/', title: 'ROC and AUC' },
    ],
  },
  {
    slug: 'sampler-slots', title: 'Sampler Slots', course: 'generative-ai', icon: 'T°', max: 6, unit: 'right sets',
    topic: 'LLM decoding: temperature, top-k and top-p (nucleus) sampling',
    blurb: 'Temperature, top-k, top-p: tap every next token the model can still pick.',
    how: ['The bars show the model\u2019s next-token probabilities at temperature 1.', 'Apply the round\u2019s settings in your head and tap every token that can still be picked.', 'After you lock in, the final renormalised chances appear.'],
    lessons: [
      { href: '/generative-ai/sampling-and-temperature/', title: 'Sampling and temperature' },
      { href: '/generative-ai/tokens-and-tokenizers/', title: 'Tokens and tokenizers' },
    ],
  },
  {
    slug: 'attention-spotlight', title: 'Attention Spotlight', course: 'generative-ai', icon: 'q·k', max: 6, unit: 'right',
    topic: 'Transformer attention: dot products, softmax, causal masks, √d scaling',
    blurb: 'Which word does "it" look at? Read the query and key arrows and pick where attention goes.',
    how: ['The query and each key are drawn as arrows (toy 2-D vectors).', 'Score = dot product ÷ √d, then softmax turns scores into weights. Tap the token that gets the most (or least) attention.', 'The weight table then shows every score, including masked tokens.'],
    lessons: [
      { href: '/generative-ai/attention-animated/', title: 'Attention, animated' },
      { href: '/generative-ai/explain-attention-simply/', title: 'Explain attention simply' },
      { href: '/generative-ai/transformers-end-to-end/', title: 'Transformers end to end' },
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
  {
    slug: 'evict', title: 'Evict!', course: 'system-design', icon: 'LRU', max: 19, unit: 'right evictions',
    topic: 'Cache eviction: LRU, LFU and FIFO',
    blurb: 'Requests stream in and the cache is full. Pick the key LRU, LFU or FIFO throws out.',
    how: ['Requests arrive left to right. Hits and free slots happen on their own.', 'On a miss with a full cache, tap the key the round\u2019s policy evicts.', 'Each key shows when it came in, when it was last used and how often.'],
    lessons: [
      { href: '/system-design/cache-eviction-lru-lfu/', title: 'Cache eviction: LRU and LFU' },
      { href: '/system-design/cache-write-strategies/', title: 'Cache write strategies' },
    ],
  },
  {
    slug: 'quorum-quest', title: 'Quorum Quest', course: 'system-design', icon: 'R+W', max: 6, unit: 'best quorums',
    topic: 'Replication quorums: R + W > N, failures, consistency vs latency',
    blurb: 'Pick W and R for your replicas. Fresh reads, survive failures, and stay fast, all at once.',
    how: ['W is how many replicas must confirm a write, R is how many a read asks.', 'The picture plays the worst case: the write reaches only W nodes, the read asks stale ones first.', 'Lock in the cheapest W and R that meet the round\u2019s rules.'],
    lessons: [
      { href: '/system-design/quorums-and-gossip/', title: 'Quorums and gossip' },
      { href: '/system-design/strong-vs-eventual-consistency/', title: 'Strong vs eventual consistency' },
      { href: '/system-design/cap-and-pacelc/', title: 'CAP and PACELC' },
    ],
  },
  {
    slug: 'git-garden', title: 'Git Garden', course: 'dev-tools', icon: '⑂', max: 8, unit: 'right',
    topic: 'Git: merge vs rebase, fast-forward, reset vs revert, cherry-pick, detached HEAD',
    blurb: 'merge or rebase? reset or revert? Pick the commit graph a git command really leaves behind.',
    how: ['You see the commit graph before, and one git command.', 'Pick which of three pictures shows the repo after it.', 'The wrong pictures are what the commands people mix it up with would do.'],
    lessons: [
      { href: '/dev-tools/branches-are-pointers/', title: 'Branches are pointers' },
      { href: '/dev-tools/merge-vs-rebase/', title: 'Merge vs rebase' },
      { href: '/dev-tools/undo-restore-reset-revert/', title: 'Undo: restore, reset, revert' },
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
