import type { APIRoute } from 'astro';
import { DAILY, type Daily } from '../../lib/daily';
export function getStaticPaths() { return DAILY.map((d) => ({ params: { n: String(d.i) }, props: { d } })); }
export const GET: APIRoute = ({ props }) => new Response(JSON.stringify((props as { d: Daily }).d), { headers: { 'Content-Type': 'application/json' } });
