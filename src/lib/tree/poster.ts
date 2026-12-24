// poster.ts — the same tree as a flat SVG, drawn at build time. It is the
// first paint, and the whole picture for no-JS, no-WebGL and reduced motion.
// Served as its own file (src/pages/tree.svg.ts) so it never weighs on HTML.
import { buildBerries, buildFallen, buildLeaves, LINES_PER_LEAF, trunkAt, type TreeModel, type Vec3 } from './model';
import { leafColor, mix } from './season';

const widthOf = (model: TreeModel): number => (model.kind === 'grove' ? 1700 : 1000); // a grove is a panorama
const H = 1000;
const MAX_LEAVES = 2600; // keeps the file small as the record grows
const YAW = 0.7;
const SUN: Vec3 = [-0.58, 0.68, 0.45];

interface P2 { x: number; y: number; z: number }

const unitOf = (model: TreeModel): number => Math.min((H * 0.9) / (model.height + 2), (widthOf(model) * 0.94) / (model.spread * 2));

/** How many real leaves one poster leaf stands for. */
export function posterScale(model: TreeModel): number {
	return Math.max(1, Math.ceil(model.clusters.reduce((n, c) => n + c.leaves, 0) / MAX_LEAVES));
}
export const posterLinesPerLeaf = (model: TreeModel): number => posterScale(model) * LINES_PER_LEAF;

function projector(model: TreeModel): (p: Vec3) => P2 {
	const s = unitOf(model);
	const tilt = model.kind === 'grove' ? 0.3 : 0.05;
	const [c, sn] = [Math.cos(YAW), Math.sin(YAW)];
	return ([x, y, z]) => {
		const depth = x * sn + z * c;
		return { x: widthOf(model) / 2 + (x * c - z * sn) * s, y: H * 0.95 - y * s + depth * s * tilt - (model.kind === 'grove' ? model.spread * s * 0.3 : 0), z: depth };
	};
}

const f = (n: number): string => n.toFixed(1);

function ribbon(points: { p: P2; r: number }[]): string {
	const left: string[] = [];
	const right: string[] = [];
	points.forEach(({ p, r }, i) => {
		const [a, b] = [points[Math.max(0, i - 1)].p, points[Math.min(points.length - 1, i + 1)].p];
		const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
		const [nx, ny] = [-(b.y - a.y) / len * r, (b.x - a.x) / len * r];
		left.push(`${f(p.x + nx)} ${f(p.y + ny)}`);
		right.unshift(`${f(p.x - nx)} ${f(p.y - ny)}`);
	});
	return `M${left.join('L')}L${right.join('L')}Z`;
}

export function buildPoster(model: TreeModel, { leaves = true } = {}): string {
	const project = projector(model);
	const unit = unitOf(model);
	const scale = posterScale(model);
	const items: { z: number; svg: string }[] = [];

	const trunk: { p: P2; r: number }[] = [];
	for (let y = 0; y <= model.height; y += 0.5) trunk.push({ p: project(trunkAt(y)), r: (0.5 * (1 - y / model.height) ** 0.9 + 0.05 + 0.6 * Math.exp(-y * 1.5)) * unit });
	if (model.kind === 'tree') items.push({ z: 0, svg: `<path fill="#6E5560" d="${ribbon(trunk)}"/>` });
	for (const l of model.limbs) items.push({ z: l.tip[0] * Math.sin(YAW) + l.tip[2] * Math.cos(YAW), svg: `<path fill="#6E5560" d="${ribbon(l.knots.map((k) => ({ p: project(k.pos), r: k.radius * unit })))}"/>` });

	const colors = model.weeks.map((w) => leafColor(w.start));
	for (const l of buildFallen(model, scale)) {
		const p = project(l.pos);
		items.push({ z: -99, svg: `<ellipse fill="${colors[Math.floor(l.week)]}" cx="${f(p.x)}" cy="${f(p.y)}" rx="${f(l.size * unit * 1.2)}" ry="${f(l.size * unit * 0.45)}"/>` });
	}
	for (const leaf of leaves ? buildLeaves(model, scale) : []) {
		const p = project(leaf.pos);
		const light = leaf.out[0] * SUN[0] + leaf.out[1] * SUN[1] + leaf.out[2] * SUN[2] - (1 - leaf.depth) * 0.4;
		const base = colors[model.clusters[leaf.cluster].week];
		const fill = light > 0.3 ? mix(base, '#FFFFFF', 0.12) : light > -0.15 ? base : mix(base, '#3E4C86', 0.4);
		const s = leaf.size * unit * 1.55;
		const a = leaf.rand * Math.PI * 2;
		const [cx, cy] = [Math.cos(a) * s, Math.sin(a) * s];
		items.push({ z: p.z, svg: `<path fill="${fill}" d="M${f(p.x - cx)} ${f(p.y - cy)}Q${f(p.x - cy * 0.7)} ${f(p.y + cx * 0.7)} ${f(p.x + cx)} ${f(p.y + cy)}Q${f(p.x + cy * 0.7)} ${f(p.y - cx * 0.7)} ${f(p.x - cx)} ${f(p.y - cy)}"/>` });
	}
	for (const b of leaves ? buildBerries(model) : []) {
		const p = project(b.pos);
		items.push({ z: p.z + 0.1, svg: `<circle fill="#E0263C" cx="${f(p.x)}" cy="${f(p.y)}" r="${f(0.07 * unit)}"/>` });
	}
	items.sort((a, b) => a.z - b.z);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${widthOf(model)} ${H}">${items.map((i) => i.svg).join('')}</svg>`;
}
