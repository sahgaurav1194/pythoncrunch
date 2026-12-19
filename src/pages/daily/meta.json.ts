import type { APIRoute } from 'astro';
import { SETS, EPOCH } from '../../lib/challenge';
export const GET: APIRoute = () => new Response(JSON.stringify({ sets: SETS.length, epoch: EPOCH }), { headers: { 'Content-Type': 'application/json' } });
