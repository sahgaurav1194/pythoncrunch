// Hinglish lesson text (content/hinglish/, built by scripts/hinglish.py). Lesson pages merge it into the
// steps at build time, as a third explanation level; PlayerShell shows the "Hinglish" button when it's there.
import hi from '../generated/hinglish/lessons.json';

const HI = hi as unknown as Record<string, [string, string][]>;
export const hasHinglish = (course: string, slug: string) => `${course}/${slug}` in HI;

export function withHinglish<L extends { steps: { explain: object; takeaway: string }[] }>(course: string, slug: string, lesson: L): L {
  const rows = HI[`${course}/${slug}`];
  if (!rows) return lesson;
  return { ...lesson, steps: lesson.steps.map((s, i) => ({ ...s, explain: { ...s.explain, hinglish: rows[i][0] }, takeawayHi: rows[i][1] })) };
}
