import type { APIRoute } from 'astro';
import index from '../../generated/index.json';
import { PARTS } from '../../parts';
import { SITE_DESCRIPTION, PYTHON_DESCRIPTION } from '../../site';
import { COURSES } from '../../courses';
import { ogPng } from '../../lib/og';

export function getStaticPaths() {
  return [
    { params: { slug: 'home' }, props: { kicker: `${COURSES.length} courses`, title: 'What do you want to learn today?', summary: SITE_DESCRIPTION } },
    { params: { slug: 'python' }, props: { kicker: `${index.length} short lessons`, title: 'Python, one animated step at a time.', summary: PYTHON_DESCRIPTION, subject: 'Python', foot: 'Free animated Python lessons' } },
    ...COURSES.filter((c) => c.status === 'soon').map((c) => ({
      params: { slug: c.key },
      props: { kicker: 'Coming soon', title: c.tagline, summary: c.blurb, subject: c.subject, foot: `Free animated ${c.subject} lessons` },
    })),
    ...index.map((l) => ({
      params: { slug: l.slug },
      props: { kicker: `Part ${l.part} · ${PARTS[l.part] ?? ''}`, title: l.title, summary: l.summary, subject: 'Python', foot: 'Free animated Python lessons' },
    })),
  ];
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await ogPng(props as Parameters<typeof ogPng>[0]), {
    headers: { 'Content-Type': 'image/png' },
  });
