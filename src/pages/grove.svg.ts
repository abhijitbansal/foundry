import type { APIRoute } from 'astro';
import { loadTreeData } from '../lib/tree/data';
import { buildGrove } from '../lib/tree/model';
import { buildPoster } from '../lib/tree/poster';

export const GET: APIRoute = () => new Response(buildPoster(buildGrove(loadTreeData())), { headers: { 'Content-Type': 'image/svg+xml' } });
