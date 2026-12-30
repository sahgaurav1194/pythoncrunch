// Learning paths: the hub lists them; /paths/<slug>/ turns each into a 30-day plan.
// Lessons are split into 30 days of roughly equal minutes, in course order. `parts` limits a course to some parts
// (so a path that only needs Python basics doesn't spend two weeks on CPython internals).
import pyIndex from '../generated/index.json';
import { course } from '../courses';
import { courseIndex } from './catalog';

export interface PathDef { slug: string; title: string; blurb: string; items: { key: string; parts?: number[] }[] }
const PY_CORE = { key: 'python', parts: [0, 1, 2, 3, 5, 6] };
export const PATHS: PathDef[] = [
  { slug: 'python-developer', title: 'Python developer', blurb: 'All of Papa Python, then the SQL and system design every backend interview touches.', items: [{ key: 'python' }, { key: 'sql', parts: [0, 1, 2, 3, 4, 5] }, { key: 'system-design', parts: [0, 1, 2, 3] }] },
  { slug: 'machine-learning-engineer', title: 'Machine learning engineer', blurb: 'Python basics, how models learn, then scikit-learn, PyTorch and the ML coding round.', items: [PY_CORE, { key: 'machine-learning' }, { key: 'scikit-learn' }, { key: 'pytorch' }, { key: 'ml-coding' }] },
  { slug: 'gen-ai-engineer', title: 'Gen AI engineer', blurb: 'From Python to transformers, RAG and fine-tuning with Hugging Face.', items: [PY_CORE, { key: 'generative-ai' }, { key: 'pytorch' }, { key: 'hugging-face' }] },
  { slug: 'deep-learning-tensorflow', title: 'Deep learning with TensorFlow', blurb: 'Python basics, machine learning ideas, then Keras hands-on.', items: [PY_CORE, { key: 'machine-learning' }, { key: 'keras' }] },
  { slug: 'agentic-ai-engineer', title: 'Agentic AI engineer', blurb: 'LLMs, agents, tools and MCP, LangGraph and running it all in production.', items: [PY_CORE, { key: 'generative-ai' }, { key: 'ai-agents' }, { key: 'langgraph' }, { key: 'llmops' }] },
  { slug: 'mlops-platform', title: 'MLOps and ML platform', blurb: 'Ship and run models: pipelines, serving, monitoring, Spark and system design.', items: [PY_CORE, { key: 'mlops' }, { key: 'pyspark' }, { key: 'system-design' }] },
  { slug: 'coding-interview', title: 'Coding interview', blurb: 'Python idioms, data structures and algorithms, SQL patterns and the ML coding round.', items: [{ key: 'python', parts: [0, 2, 3, 9, 10] }, { key: 'dsa' }, { key: 'sql', parts: [2, 3, 5, 8] }, { key: 'ml-coding' }] },
  { slug: 'data-scientist', title: 'Data scientist', blurb: 'Statistics, pandas, charts and models, plus framing the business problem.', items: [PY_CORE, { key: 'statistics' }, { key: 'pandas' }, { key: 'data-viz' }, { key: 'machine-learning', parts: [0, 1, 2, 3] }, { key: 'problem-framing' }] },
  { slug: 'data-analyst', title: 'Data analyst', blurb: 'SQL first, then statistics, Excel and Power BI, pandas and charts that tell the story.', items: [{ key: 'sql', parts: [0, 1, 2, 3, 4, 5, 8] }, { key: 'statistics', parts: [0, 1, 2, 3] }, { key: 'business-analyst', parts: [4, 5, 6] }, { key: 'python', parts: [0, 1, 2] }, { key: 'pandas', parts: [1, 2, 3] }, { key: 'data-viz' }, { key: 'problem-framing', parts: [2] }] },
  { slug: 'ai-ml-engineer', title: 'AI/ML engineer', blurb: 'Classic machine learning and LLMs together: scikit-learn, neural networks, RAG, agents and shipping models.', items: [PY_CORE, { key: 'machine-learning', parts: [0, 1, 2, 3, 4, 6, 7, 8] }, { key: 'scikit-learn' }, { key: 'generative-ai', parts: [0, 1, 2, 3, 4, 5, 6] }, { key: 'ai-apps', parts: [0] }, { key: 'mlops', parts: [0, 1, 3, 5] }] },
  { slug: 'business-analyst', title: 'Business analyst', blurb: 'Requirements, process maps, KPIs, Excel and Power BI, plus the SQL and statistics behind the numbers.', items: [{ key: 'business-analyst' }, { key: 'sql', parts: [0, 1, 2, 3, 4] }, { key: 'statistics', parts: [3] }, { key: 'problem-framing', parts: [2, 3] }] },
  { slug: 'data-engineer', title: 'Data engineer', blurb: 'SQL, pipelines, warehouses and streams, Spark and the system design around them.', items: [PY_CORE, { key: 'sql' }, { key: 'data-engineering' }, { key: 'pyspark' }, { key: 'system-design', parts: [0, 2, 4] }] },
  { slug: 'cloud-engineer', title: 'Cloud engineer', blurb: 'AWS and Google Cloud side by side, plus the GitHub Actions, containers and Linux behind every deployment.', items: [{ key: 'dev-tools', parts: [4] }, { key: 'aws', parts: [0, 1, 2, 3, 5, 7, 9] }, { key: 'gcp', parts: [0, 1, 2, 5, 7] }, { key: 'github', parts: [5] }, { key: 'mlops', parts: [1] }] },
  { slug: 'api-developer', title: 'API developer', blurb: 'Python basics, API design from first request to payments, GitHub, and shipping it all on AWS.', items: [PY_CORE, { key: 'sql', parts: [0, 1, 2, 3] }, { key: 'api' }, { key: 'ai-apps', parts: [0] }, { key: 'github', parts: [0, 1, 2, 5] }, { key: 'aws', parts: [0, 1, 6] }] },
  { slug: 'forward-deployed-engineer', title: 'Forward deployed engineer', blurb: 'The whole FDE job, plus the API, agent and evaluation lessons that customer projects lean on.', items: [{ key: 'fde' }, { key: 'api', parts: [0, 3, 4] }, { key: 'generative-ai', parts: [3, 4] }, { key: 'ai-agents', parts: [0, 1] }, { key: 'llmops', parts: [0] }] },
  { slug: 'ai-app-builder', title: 'AI app builder', blurb: 'Build and ship LLM apps: APIs, frameworks and doing it responsibly.', items: [PY_CORE, { key: 'ai-apps' }, { key: 'generative-ai' }, { key: 'llm-frameworks' }, { key: 'responsible-ai' }] },
  { slug: 'nlp-and-speech', title: 'NLP and speech', blurb: 'Text and audio models from tokenizers to transformers.', items: [PY_CORE, { key: 'nlp' }, { key: 'hugging-face' }, { key: 'generative-ai' }] },
  { slug: 'interview-soft-skills', title: 'Interview soft skills', blurb: 'Frame problems, talk about risk and fairness, and work like a senior engineer.', items: [{ key: 'problem-framing' }, { key: 'responsible-ai' }, { key: 'dev-tools' }] },
];

export interface PathLesson { href: string; key: string; title: string; minutes: number; course: string }
export interface PathDay { day: number; minutes: number; lessons: PathLesson[] }
export const DAYS = 30;

export function pathLessons(p: PathDef): PathLesson[] {
  return p.items.flatMap(({ key, parts }) => {
    const c = course(key);
    const idx = key === 'python' ? pyIndex : courseIndex(key);
    return idx.filter((l) => !parts || parts.includes(l.part))
      .map((l) => ({ href: `/${key}/${l.slug}/`, key: `${key}/${l.slug}`, title: l.title, minutes: l.minutes, course: c.name.replace('Papa ', '') }));
  });
}

/** Split a path into DAYS days of about equal minutes, keeping lesson order. */
export function plan(p: PathDef): PathDay[] {
  const ls = pathLessons(p);
  const total = ls.reduce((a, l) => a + l.minutes, 0);
  const days: PathDay[] = Array.from({ length: DAYS }, (_, i) => ({ day: i + 1, minutes: 0, lessons: [] }));
  let acc = 0;
  ls.forEach((l, i) => {
    // day by the lesson's midpoint in the running total, but never leave a day empty at the end
    let d = Math.min(DAYS - 1, Math.floor(((acc + l.minutes / 2) / total) * DAYS));
    d = Math.max(d, DAYS - (ls.length - i));
    days[Math.min(d, DAYS - 1)].lessons.push(l);
    acc += l.minutes;
  });
  days.forEach((d) => (d.minutes = d.lessons.reduce((a, l) => a + l.minutes, 0)));
  return days;
}
