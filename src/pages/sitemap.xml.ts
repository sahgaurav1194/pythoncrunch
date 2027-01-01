import type { APIRoute } from 'astro';
import index from '../generated/index.json';
import { abs } from '../site';
import { COURSES } from '../courses';
import { courseIndex } from '../lib/catalog';
import { ROLES, qHref } from '../lib/interview';
import { sheetCourses } from '../lib/sheets';
import { COMPARISONS } from '../lib/compare';
import { PATHS } from '../lib/paths';
import { ROLE_GUIDES } from '../lib/skills';
import { partQuizzes } from '../lib/quiz';
import { GAMES } from '../lib/games';
import { ERRORS, errorHref } from '../lib/errors';
import { COMPANIES, companyHref } from '../lib/companies';
import reviews from '../reviews.json';
import { PROJECTS, projectHref } from '../lib/projects';

export const GET: APIRoute = () => {
  const urls = ['/', '/courses/', '/practice/', ...COURSES.map((c) => `/${c.key}/`), '/privacy/', '/help/', '/refunds/', '/terms/', ...(reviews.length ? ['/reviews/'] : []), '/interview-questions/', ...ROLES.map((r) => `/interview-questions/${r.slug}/`), ...ROLES.flatMap((r) => r.questions.map((q) => qHref(r, q))),
    ...sheetCourses().map((c) => `/${c.key}/cheat-sheet/`), '/paths/', ...PATHS.map((p) => `/paths/${p.slug}/`), '/plan/', '/interview-prep/', ...ROLE_GUIDES.map((g) => `/interview-prep/${g.slug}/`), '/interview-questions/mock/', '/daily/',
    ...sheetCourses().flatMap((c) => partQuizzes(c).filter((q) => q.qs.length >= 3).map((q) => `/${c.key}/quiz/${q.part}/`)),
    '/python/visualize/', '/sql/playground/', '/games/', ...GAMES.map((g) => `/games/${g.slug}/`), '/errors/', ...ERRORS.map(errorHref), '/resume-check/', '/companies/', ...COMPANIES.map(companyHref), '/projects/', ...PROJECTS.map(projectHref), '/cards/',
    '/compare/', ...COMPARISONS.map((x) => `/compare/${x.slug}/`), ...index.map((l) => `/python/${l.slug}/`),
    ...COURSES.filter((c) => c.key !== 'python' && c.status === 'live').flatMap((c) => courseIndex(c.key).map((l) => `/${c.key}/${l.slug}/`))];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${abs(u)}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
