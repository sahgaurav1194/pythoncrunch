import type { APIRoute } from 'astro';
import index from '../generated/index.json';
import { abs } from '../site';
import { COURSES } from '../courses';
import { courseIndex } from '../lib/catalog';
import { ROLES } from '../lib/interview';

export const GET: APIRoute = () => {
  const urls = ['/', ...COURSES.map((c) => `/${c.key}/`), '/privacy/', '/interview-questions/', ...ROLES.map((r) => `/interview-questions/${r.slug}/`), ...index.map((l) => `/python/${l.slug}/`),
    ...COURSES.filter((c) => c.key !== 'python' && c.status === 'live').flatMap((c) => courseIndex(c.key).map((l) => `/${c.key}/${l.slug}/`))];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${abs(u)}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
