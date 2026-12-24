import type { APIRoute } from 'astro';
import { aiToolingProjects, appsProjects, foundationProjects } from '../data/projects';
import { llmsText } from '../lib/machine';
import { loadTreeData } from '../lib/tree/data';

const groups = [
	{ title: 'Apps', projects: appsProjects },
	{ title: 'AI tooling', projects: aiToolingProjects },
	{ title: 'Foundation', projects: foundationProjects },
];
export const GET: APIRoute = () => new Response(llmsText(loadTreeData(), groups), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
