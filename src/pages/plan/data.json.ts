// Skill list + lessons for the job-posting study plan; fetched by /plan/ only when a plan is made.
import type { APIRoute } from 'astro';
import { planData } from '../../lib/plan';
export const GET: APIRoute = () => new Response(JSON.stringify(planData()), { headers: { 'Content-Type': 'application/json' } });
