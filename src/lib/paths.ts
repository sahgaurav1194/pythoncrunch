// Learning paths: the hub lists them; /paths/<slug>/ turns each into a 30-day plan.
// A path is 4 or 5 stages (src/lib/stages.ts). Each stage gets days in proportion to its minutes, and its chapters are
// spread over those days. `parts` in a stage limits a course to some parts, so a path that only needs Python basics
// doesn't spend two weeks on CPython internals.
import pyIndex from '../generated/index.json';
import { course } from '../courses';
import { courseIndex } from './catalog';
import { PROJECTS } from './projects';
import { S, type PathItem, type Stage } from './stages';

export interface PathDef { slug: string; title: string; blurb: string; stages: Stage[] }
export const PATHS: PathDef[] = [
  { slug: 'python-developer', title: 'Python developer', blurb: 'All of Python, then the SQL and system design every backend interview touches.', stages: [S.devA, S.devB, S.devC, S.devD, S.devE] },
  { slug: 'machine-learning-engineer', title: 'Machine learning engineer', blurb: 'Python basics, how models learn, then scikit-learn, PyTorch and the ML coding round.', stages: [S.py, S.ml1, S.ml2, S.sk, S.ptRound] },
  { slug: 'gen-ai-engineer', title: 'Gen AI engineer', blurb: 'From Python to transformers, RAG and fine-tuning with Hugging Face.', stages: [S.py1, S.py2, S.genai, S.pt, S.hf] },
  { slug: 'deep-learning-tensorflow', title: 'Deep learning with TensorFlow', blurb: 'Python basics, machine learning ideas, then Keras hands-on.', stages: [S.py1, S.py2, S.ml1, S.ml2, S.keras] },
  { slug: 'agentic-ai-engineer', title: 'Agentic AI engineer', blurb: 'LLMs, agents, tools and MCP, LangGraph and running it all in production.', stages: [S.py, S.genai, S.agents, S.lgOps] },
  { slug: 'mlops-platform', title: 'MLOps and ML platform', blurb: 'Ship and run models: pipelines, serving, monitoring, Spark and system design.', stages: [S.py, S.mlops, S.sparkBlocks, S.sdCases] },
  { slug: 'coding-interview', title: 'Coding interview', blurb: 'Python idioms, data structures and algorithms, SQL patterns and the ML coding round.', stages: [S.ciA, S.ciB, S.ciC, S.ciD] },
  { slug: 'data-scientist', title: 'Data scientist', blurb: 'Statistics, pandas, charts and models, plus framing the business problem.', stages: [S.py, S.stats, S.pandas, S.vizMl, S.framing] },
  { slug: 'data-analyst', title: 'Data analyst', blurb: 'SQL first, then statistics, Excel and Power BI, pandas and charts that tell the story.', stages: [S.daSql, S.daBi, S.daPy, S.daPandas, S.daViz] },
  { slug: 'ai-ml-engineer', title: 'AI/ML engineer', blurb: 'Classic machine learning and LLMs together: scikit-learn, neural networks, RAG, agents and shipping models.', stages: [S.py, S.mlAll, S.sk, S.genaiCore, S.appsOps] },
  { slug: 'business-analyst', title: 'Business analyst', blurb: 'Requirements, process maps, KPIs, Excel and Power BI, plus the SQL and statistics behind the numbers.', stages: [S.baA, S.baB, S.baC, S.baD] },
  { slug: 'data-engineer', title: 'Data engineer', blurb: 'SQL, pipelines, warehouses and streams, Spark and the system design around them.', stages: [S.py, S.sqlAll, S.de, S.sparkSd] },
  { slug: 'cloud-engineer', title: 'Cloud engineer', blurb: 'AWS and Google Cloud side by side, plus the GitHub Actions, containers and Linux behind every deployment.', stages: [S.clA, S.clB, S.clC, S.clD, S.clE] },
  { slug: 'api-developer', title: 'API developer', blurb: 'Python basics, API design from first request to payments, GitHub, and shipping it all on AWS.', stages: [S.py1, S.py2, S.apiA, S.apiB, S.apiC] },
  { slug: 'forward-deployed-engineer', title: 'Forward deployed engineer', blurb: 'The whole FDE job, plus the API, agent and evaluation chapters that customer projects lean on.', stages: [S.fdeA, S.fdeB, S.fdeC, S.fdeD] },
  { slug: 'ai-app-builder', title: 'AI app builder', blurb: 'Build and ship LLM apps: APIs, frameworks and doing it responsibly.', stages: [S.py1, S.py2, S.apps, S.genai, S.frameworksSafe] },
  { slug: 'nlp-and-speech', title: 'NLP and speech', blurb: 'Text and audio models from tokenizers to transformers.', stages: [S.py1, S.py2, S.nlp, S.hf, S.genai] },
  { slug: 'interview-soft-skills', title: 'Interview soft skills', blurb: 'Frame problems, talk about risk and fairness, and work like a senior engineer.', stages: [S.framing, S.ssB, S.ssC, S.ssD] },
];

export interface PathLesson { href: string; key: string; title: string; minutes: number; course: string }
export interface PathDay { day: number; minutes: number; lessons: PathLesson[] }
export const DAYS = 30;

const itemLessons = ({ key, parts }: PathItem): PathLesson[] => {
  const c = course(key);
  const idx = key === 'python' ? pyIndex : courseIndex(key);
  return idx.filter((l) => !parts || parts.includes(l.part))
    .map((l) => ({ href: `/${key}/${l.slug}/`, key: `${key}/${l.slug}`, title: l.title, minutes: l.minutes, course: c.name }));
};
const sum = (ls: { minutes: number }[]) => ls.reduce((a, l) => a + l.minutes, 0);

export const pathLessons = (p: PathDef): PathLesson[] => p.stages.flatMap((s) => s.items.flatMap(itemLessons));
/** The courses a path uses, in order. */
export const pathCourses = (p: PathDef) => [...new Set(p.stages.flatMap((s) => s.items.map((i) => i.key)))].map(course);

export interface PathStage extends Stage { n: number; from: number; to: number; days: PathDay[]; lessons: PathLesson[]; minutes: number }

/** The path's stages with their days: 30 days in all, shared out by minutes, at least 2 each. */
export function pathStages(p: PathDef): PathStage[] {
  const ls = p.stages.map((s) => s.items.flatMap(itemLessons));
  for (const s of p.stages) if (s.project.guide && !PROJECTS.some((x) => x.slug === s.project.guide)) throw new Error(`stages.ts: no project "${s.project.guide}"`);
  if (ls.some((l) => !l.length)) throw new Error(`Path ${p.slug}: a stage has no chapters`);
  const keys = ls.flat().map((l) => l.key);
  if (new Set(keys).size !== keys.length) throw new Error(`Path ${p.slug}: a chapter is in two stages`);
  const total = sum(ls.flat()), want = ls.map((l) => (sum(l) / total) * DAYS);
  const days = want.map((w) => Math.max(2, Math.floor(w)));
  while (days.reduce((a, b) => a + b) < DAYS) { // the stage that is most short of days gets the next one
    const gap = want.map((w, i) => w - days[i]);
    days[gap.indexOf(Math.max(...gap))]++;
  }
  let from = 1;
  return p.stages.map((s, i) => {
    const st = { ...s, n: i + 1, from, to: from + days[i] - 1, days: spread(ls[i], days[i], from), lessons: ls[i], minutes: sum(ls[i]) };
    from += days[i];
    return st;
  });
}

/** Spread chapters over `n` days of about equal minutes, keeping their order. */
function spread(ls: PathLesson[], n: number, from: number): PathDay[] {
  const total = sum(ls);
  const days: PathDay[] = Array.from({ length: n }, (_, i) => ({ day: from + i, minutes: 0, lessons: [] }));
  let acc = 0;
  ls.forEach((l, i) => {
    // day by the chapter's midpoint in the running total, but never leave a day empty at the end
    let d = Math.min(n - 1, Math.floor(((acc + l.minutes / 2) / total) * n));
    d = Math.max(d, n - (ls.length - i));
    days[Math.min(d, n - 1)].lessons.push(l);
    acc += l.minutes;
  });
  days.forEach((d) => (d.minutes = sum(d.lessons)));
  return days;
}
