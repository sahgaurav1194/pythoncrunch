// "What do you want to become?" blocks on the hub (CareerBlocks.astro). Pay is in LPA (lakh rupees a year), India.
// The numbers here stay as published; the page shows them through payRange(), in multiples of 5.
// Every range is a published figure for that experience band: never fill a gap by guessing, leave the row out.
// AmbitionBox bands were read through Masai's December 2026 round-ups (its own pages are blocked to our tools).
export interface PayBand { exp: string; lo: number; hi: number }
export interface Career { name: string; short?: string; icon: string; href: string; learn: string; grad: [string, string]; pay: PayBand[]; src: keyof typeof SOURCES; estimate?: boolean; /** lo = hi = the published average of the band, because no range is published */ avg?: boolean }
export const SOURCES = {
  ai: { label: 'AmbitionBox, Dec 2026 (AI Engineer)', url: 'https://www.masaischool.com/resources/ai-engineer-salary-in-india' },
  ml: { label: 'AmbitionBox, Dec 2026 (ML and AI/ML Engineer)', url: 'https://www.masaischool.com/resources/machine-learning-engineer-salary-in-india' },
  da: { label: 'AmbitionBox, Dec 2026 (Data Analyst)', url: 'https://www.masaischool.com/resources/data-analyst-salary-in-india' },
  ba: { label: 'AmbitionBox, Nov 2026 (Business Analyst)', url: 'https://www.masaischool.com/resources/business-analyst-salary-in-india' },
  ds: { label: 'AmbitionBox, Dec 2026 (Data Scientist)', url: 'https://www.masaischool.com/resources/data-scientist-salary-in-india-2027' },
  de: { label: 'AmbitionBox, Nov 2026 (Data Engineer)', url: 'https://www.masaischool.com/resources/data-engineer-salary-in-india' },
  genai: { label: 'Glassdoor India, Oct 2026 (Gen AI Engineer, via Scaler)', url: 'https://www.scaler.com/topics/generative-ai-salary-in-india/' },
  agentic: { label: 'AmbitionBox, Sep 2026 (Agentic AI Engineer, via KnowledgeHut)', url: 'https://www.knowledgehut.com/blog/artificial-intelligence/agentic-ai-engineer-salary' },
  fde: { label: 'OwnYourCareer estimate, Jul 2026 (FDE, via Build Fast with AI)', url: 'https://www.buildfastwithai.com/blogs/forward-deployed-engineer-salary-india' },
};
/** Range shown on the page: start rounded down and end rounded up to a multiple of 5, never starting below 5 (4 to 31 -> 5 to 35). */
export const payRange = (lo: number, hi: number): [number, number] => [Math.max(5, Math.floor(lo / 5) * 5), Math.ceil(hi / 5) * 5];
const b = (exp: string, lo: number, hi: number): PayBand => ({ exp, lo, hi });
export const CAREERS: Career[] = [
  { name: 'Forward Deployed Engineer', short: 'FDE', icon: '🚀', href: '/fde/', learn: 'FDE course', grad: ['#ffb347', '#ff7a59'], src: 'fde', estimate: true, pay: [b('0–2 yrs', 18, 28), b('3–6 yrs', 28, 55), b('7+ yrs', 55, 90)] },
  { name: 'AI Engineer', icon: '🤖', href: '/paths/ai-app-builder/', learn: '30-day path', grad: ['#7ee8fa', '#5aa9ff'], src: 'ai', pay: [b('1–3 yrs', 10.3, 11.3), b('3–6 yrs', 15.3, 17)] },
  { name: 'Gen AI Engineer', icon: '✨', href: '/paths/gen-ai-engineer/', learn: '30-day path', grad: ['#d9a7ff', '#a07bff'], src: 'genai', pay: [b('1–3 yrs', 4, 10), b('4–6 yrs', 12, 31)] },
  { name: 'Agentic AI Engineer', icon: '🦾', href: '/paths/agentic-ai-engineer/', learn: '30-day path', grad: ['#f3b8ff', '#e58bff'], src: 'agentic', avg: true, pay: [b('1–3 yrs', 8, 8), b('3–6 yrs', 11.4, 11.4), b('6–9 yrs', 23.7, 23.7)] },
  { name: 'Machine Learning Engineer', icon: '🧠', href: '/paths/machine-learning-engineer/', learn: '30-day path', grad: ['#8ef5c4', '#2fcf9a'], src: 'ml', pay: [b('1–3 yrs', 9.2, 10.2), b('3–6 yrs', 13.1, 14.5), b('6–9 yrs', 20, 22.2)] },
  { name: 'AI/ML Engineer', icon: '⚙️', href: '/paths/ai-ml-engineer/', learn: '30-day path', grad: ['#ff9ecb', '#ff6fa3'], src: 'ml', pay: [b('1–3 yrs', 11.5, 12.7), b('3–6 yrs', 16.6, 18.4), b('6–9 yrs', 24.6, 30.5)] },
  { name: 'Data Analyst', icon: '📊', href: '/paths/data-analyst/', learn: '30-day path', grad: ['#ffe66d', '#ffc930'], src: 'da', pay: [b('1–3 yrs', 5.2, 5.7), b('3–6 yrs', 7.2, 7.9), b('Senior', 13, 14.4)] },
  { name: 'Business Analyst', icon: '💼', href: '/business-analyst/', learn: 'BA course', grad: ['#b9f27c', '#7fd957'], src: 'ba', pay: [b('1–3 yrs', 7, 7.7), b('3–6 yrs', 8.7, 9.7), b('6–9 yrs', 11.4, 12.6)] },
  { name: 'Data Scientist', icon: '🔬', href: '/paths/data-scientist/', learn: '30-day path', grad: ['#9fd0ff', '#7d9bff'], src: 'ds', pay: [b('1–3 yrs', 11.3, 12.5), b('3–6 yrs', 15, 16.5), b('6–9 yrs', 20.4, 22.5)] },
  { name: 'Data Engineer', icon: '🛢️', href: '/paths/data-engineer/', learn: '30-day path', grad: ['#ffb3a7', '#ff8a80'], src: 'de', pay: [b('1–3 yrs', 7.5, 8.3), b('3–6 yrs', 11.3, 12.5), b('6–9 yrs', 17.5, 19.4)] },
];
