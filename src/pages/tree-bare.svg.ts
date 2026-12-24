import type { APIRoute } from 'astro';
import { loadTreeData } from '../lib/tree/data';
import { buildTree } from '../lib/tree/model';
import { buildPoster } from '../lib/tree/poster';

export const GET: APIRoute = () => new Response(buildPoster(buildTree(loadTreeData()), { leaves: false }), { headers: { 'Content-Type': 'image/svg+xml' } });
