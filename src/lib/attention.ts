// Attention Spotlight: toy 2-D query and key vectors (made up for the game, not from a real model),
// scored the way a transformer does: softmax(q · k / √d), with an optional causal mask.
export interface Round {
  title: string; tokens: string[]; keys: [number, number][]; q: [number, number]; qi: number; causal?: boolean;
  ask: 'max' | 'min' | { choices: string[]; answer: number }; scale?: number; story: string; why: string;
}
export const D = 2;
export const ROUNDS: Round[] = [
  { title: 'Who is "it"?', tokens: ['The', 'cat', 'sat', 'because', 'it'], keys: [[-0.3, 1.0], [1.6, 0.9], [0.3, -0.8], [-0.6, 0.4], [0.9, -0.3]], q: [1.2, 0.7], qi: 4, ask: 'max',
    story: 'The query for "it" scores every key. Which token gets the most attention?', why: 'The key for "cat" points the same way as the query and is long, so its dot product (and weight) is biggest.' },
  { title: 'Length beats angle', tokens: ['a', 'red', 'big', 'ball'], keys: [[0.9, 0.1], [2.2, 1.8], [0.2, 1.0], [-0.5, -0.2]], q: [1, 0], qi: 3, ask: 'max',
    story: 'The query points right. "a" points almost exactly right, "red" is at an angle but much longer.', why: 'Attention uses the dot product, not the angle: 2.2 beats 0.9. Length counts (unlike cosine similarity).' },
  { title: 'No peeking ahead', tokens: ['I', 'love', 'hot', 'tea'], keys: [[0.2, 0.1], [0.8, 0.6], [0.4, 0.3], [2.0, 1.5]], q: [1, 0.8], qi: 2, causal: true, ask: 'max',
    story: 'A GPT-style model reading "hot". The causal mask hides tokens after it. Which visible token wins?', why: '"tea" would win, but it comes later, so the mask sets its score to −∞ (weight 0). Among I, love, hot, "love" wins.' },
  { title: 'Least attention', tokens: ['stocks', 'fell', 'on', 'Monday'], keys: [[1.4, 0.2], [0.9, 1.1], [-1.2, -0.4], [0.1, 0.9]], q: [1, 0.3], qi: 1, ask: 'min',
    story: 'Which token gets the smallest weight from the query for "fell"?', why: '"on" points the opposite way: a negative dot product, so after softmax its weight is the smallest.' },
  { title: 'Double the query', tokens: ['x', 'y', 'z'], keys: [[1, 0], [0.5, 0.5], [0, 1]], q: [1, 0.2], qi: 0, scale: 2, ask: { choices: ['Sharper: the top weight grows', 'Flatter: weights even out', 'Exactly the same'], answer: 0 },
    story: 'Multiply the query by 2. What happens to the attention weights?', why: 'Scaling every score up makes softmax more peaked, like a lower temperature. The winner takes more.' },
  { title: 'Why divide by √d?', tokens: ['x', 'y', 'z'], keys: [[1, 0], [0.5, 0.5], [0, 1]], q: [1, 0.2], qi: 0, ask: { choices: ['It stops scores growing with dimension, so softmax doesn\u2019t saturate', 'It makes the weights add up to 1', 'It removes negative scores'], answer: 0 },
    story: 'Real models score with q · k / √d. What is the √d for?', why: 'Dot products grow with the vector size d. Without dividing by √d, big models get huge scores, softmax goes nearly one-hot and gradients vanish.' },
];

export function weights(r: Round, scale = 1): number[] {
  const q = r.q.map((v) => v * scale);
  const s = r.keys.map((k, i) => (r.causal && i > r.qi ? -Infinity : (q[0] * k[0] + q[1] * k[1]) / Math.sqrt(D)));
  const m = Math.max(...s), e = s.map((v) => (v === -Infinity ? 0 : Math.exp(v - m))), t = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / t);
}
