// Build-time side of the job-posting study plan: resolves src/lib/skills.ts into lessons, interview questions and
// games. /plan/data.json (fetched by /plan/ only when a plan is made) and the /interview-prep/<role>/ pages use it.
import pyIndex from '../generated/index.json';
import { course } from '../courses';
import { courseIndex } from './catalog';
import { GAMES } from './games';
import { ROLES, qHref } from './interview';
import { SKILLS, ROLE_GUIDES, type Skill } from './skills';

export interface PlanLesson { key: string; title: string; minutes: number; course: string }
export interface PlanSkill { id: string; name: string; level: number; terms: string[]; needs: string[]; lessons: number[]; iq: [string, string][]; games: [string, string][] }
export interface PlanData { lessons: PlanLesson[]; skills: PlanSkill[]; roles: { slug: string; name: string; terms: string[]; iq: string }[] }

const short = (key: string) => course(key).name.replace('Papa ', '');

/** Lessons of one skill, in course order. */
export function skillLessons(s: Skill): PlanLesson[] {
  return s.from.flatMap(({ key, parts }) => (key === 'python' ? pyIndex : courseIndex(key))
    .filter((l) => !parts || parts.includes(l.part))
    .map((l) => ({ key: `${key}/${l.slug}`, title: l.title, minutes: l.minutes, course: short(key) })));
}

const allQs = ROLES.flatMap((r) => r.questions.map((q) => ({ r, q })));
/** Interview questions whose linked lesson belongs to the skill, easiest first. */
export function skillQuestions(s: Skill, max = 4): [string, string][] {
  const keys = new Set(skillLessons(s).map((l) => `/${l.key}/`));
  const rank = (lv: string) => ['Easy', 'Medium', 'Hard'].indexOf(lv);
  const seen = new Set<string>();
  return allQs.filter(({ q }) => q.lesson && keys.has(q.lesson.href))
    .sort((a, b) => rank(a.q.level) - rank(b.q.level))
    .filter(({ q }) => (seen.has(q.q) ? false : (seen.add(q.q), true)))
    .slice(0, max).map(({ r, q }) => [q.q.replace(/<[^>]+>/g, ''), qHref(r, q)]);
}

export function planData(): PlanData {
  const lessons: PlanLesson[] = [], at = new Map<string, number>();
  const skills = SKILLS.map((s) => ({
    id: s.id, name: s.name, level: s.level, terms: s.terms, needs: s.needs ?? [],
    lessons: skillLessons(s).map((l) => { if (!at.has(l.key)) { at.set(l.key, lessons.length); lessons.push(l); } return at.get(l.key)!; }),
    iq: skillQuestions(s, 3),
    games: (s.games ?? []).map((g) => GAMES.find((x) => x.slug === g)).filter(Boolean).map((g) => [g!.title, `/games/${g!.slug}/`] as [string, string]),
  }));
  return { lessons, skills, roles: ROLE_GUIDES.map(({ slug, name, terms, iq }) => ({ slug, name, terms, iq })) };
}
