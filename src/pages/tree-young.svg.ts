import type { APIRoute } from 'astro';
import { loadTreeData } from '../lib/tree/data';
import { buildTree, firstWeeks } from '../lib/tree/model';
import { buildPoster } from '../lib/tree/poster';

/** The still for the 404 page's sapling. */
export const YOUNG_WEEKS = 3;
export const GET: APIRoute = () => new Response(buildPoster(buildTree(firstWeeks(loadTreeData(), YOUNG_WEEKS))), { headers: { 'Content-Type': 'image/svg+xml' } });
