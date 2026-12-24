import type { APIRoute } from 'astro';
import { treeText } from '../lib/machine';
import { loadTreeData } from '../lib/tree/data';

export const GET: APIRoute = () => new Response(treeText(loadTreeData()), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
