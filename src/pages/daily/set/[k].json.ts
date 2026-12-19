import type { APIRoute } from 'astro';
import { SETS } from '../../../lib/challenge';
export function getStaticPaths() { return SETS.map((s, k) => ({ params: { k: String(k) }, props: { s } })); }
export const GET: APIRoute = ({ props }) => new Response(JSON.stringify((props as { s: unknown }).s), { headers: { 'Content-Type': 'application/json' } });
