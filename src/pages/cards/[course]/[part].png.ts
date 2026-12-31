import { partNo } from '../../../lib/levels';
// Build-time cheat-sheet share cards (1080x1350 PNG), one per course part. Listed on /cards/ and linked from each cheat sheet.
import type { APIRoute } from 'astro';
import { cardPng } from '../../../lib/og';
import { shareCards, type ShareCard } from '../../../lib/sheets';

export function getStaticPaths() {
  // Full size for sharing, plus a 360 px thumbnail for the /cards/ gallery.
  return shareCards().flatMap((x) => [
    { params: { course: x.course.key, part: String(x.part) }, props: { x, w: 1080 } },
    { params: { course: x.course.key, part: `${x.part}-thumb` }, props: { x, w: 360 } },
  ]);
}

export const GET: APIRoute = async ({ props }) => {
  const { x, w } = props as { x: ShareCard; w: number };
  const png = await cardPng({ subject: x.course.subject, kicker: `Cheat sheet · Part ${partNo(x.course.key, x.part)}`, title: x.title, points: x.points, link: `papacode.dev/${x.course.key}/cheat-sheet/`, foot: `${x.lessons} short chapters in this part, each one animated step by step.` }, w);
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
