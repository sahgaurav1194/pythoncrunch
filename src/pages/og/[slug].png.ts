import type { APIRoute } from 'astro';
import index from '../../generated/index.json';
import { PARTS } from '../../parts';
import { SITE_DESCRIPTION } from '../../site';
import { ogPng } from '../../lib/og';

export function getStaticPaths() {
  return [
    { params: { slug: 'home' }, props: { kicker: `${index.length} short lessons`, title: 'Python, one animated step at a time.', summary: SITE_DESCRIPTION } },
    ...index.map((l) => ({
      params: { slug: l.slug },
      props: { kicker: `Part ${l.part} · ${PARTS[l.part] ?? ''}`, title: l.title, summary: l.summary },
    })),
  ];
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await ogPng(props as { kicker: string; title: string; summary: string }), {
    headers: { 'Content-Type': 'image/png' },
  });
