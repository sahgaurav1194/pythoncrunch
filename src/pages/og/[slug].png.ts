import type { APIRoute } from 'astro';
import { partNo } from '../../lib/levels';
import index from '../../generated/index.json';
import { PARTS } from '../../parts';
import { PYTHON_DESCRIPTION } from '../../site';
import { COURSES } from '../../courses';
import { ogPng } from '../../lib/og';
import { courseIndex } from '../../lib/catalog';

export function getStaticPaths() {
  return [
    { params: { slug: 'home' }, props: { kicker: `${COURSES.length} courses`, title: 'Learn Python, SQL, ML and AI, one animated step at a time.', summary: 'Short animated chapters, interview questions and practice for beginners and job-seekers. Free.' } },
    { params: { slug: 'python' }, props: { kicker: `${index.length} short chapters`, title: 'Python, one animated step at a time.', summary: PYTHON_DESCRIPTION, subject: 'Python', foot: 'Free animated Python chapters' } },
    ...COURSES.filter((c) => c.key !== 'python').map((c) => {
      const n = courseIndex(c.key).length;
      const live = c.status === 'live' && n > 0;
      return {
        params: { slug: c.key },
        props: { kicker: live ? `${n} short chapters` : 'Coming soon', title: c.tagline, summary: c.blurb, subject: c.subject, foot: `Free animated ${c.subject} chapters` },
      };
    }),
    ...COURSES.filter((c) => c.key !== 'python' && c.status === 'live').flatMap((c) =>
      courseIndex(c.key).map((l) => ({
        params: { slug: `${c.key}-${l.slug}` },
        props: { kicker: `Part ${partNo(c.key, l.part)} · ${c.outline[l.part]?.title ?? ''}`, title: l.title, summary: l.summary, subject: c.subject, foot: `Free animated ${c.subject} chapters` },
      }))),
    ...index.map((l) => ({
      params: { slug: l.slug },
      props: { kicker: `Part ${partNo('python', l.part)} · ${PARTS[l.part] ?? ''}`, title: l.title, summary: l.summary, subject: 'Python', foot: 'Free animated Python chapters' },
    })),
  ];
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await ogPng(props as Parameters<typeof ogPng>[0]), {
    headers: { 'Content-Type': 'image/png' },
  });
