// model.ts — turns the weekly record into a tree. Pure and deterministic
// (seeded), so the build-time poster and the browser scene draw the same
// tree. What each part means: docs/plans/2026-12-23-the-tree.md.
import type { WeeklyDigest } from '../weekly.types';

export type Vec3 = [number, number, number];

export const LINES_PER_LEAF = 100;
const CROWN_HEIGHT = 14.5;
const MAX_STEP = 0.58;
const TRUNK_BASE = 3.2; // bare trunk under the first recorded week
const GOLDEN_ANGLE = 2.399963;

export interface TreeWeek {
	id: string;
	start: string;
	end: string;
	lines: number;
	removed: number;
	merges: number;
	lead: string | null;
	leadLines: number;
	fresh: string[]; // repos whose limb starts this week
}

export interface Cluster {
	repo: string;
	limb: number;
	week: number;
	lines: number;
	merges: number;
	leaves: number;
	pos: Vec3;
	radius: number;
}

export interface Limb {
	repo: string;
	first: number;
	last: number;
	angle: number;
	lines: number;
	/** One knot per half week from `first` to just past `last`. */
	knots: { week: number; pos: Vec3; radius: number }[];
	tip: Vec3;
}

export interface TreeData {
	weeks: TreeWeek[];
	repos: { repo: string; rows: [week: number, lines: number, merges: number][] }[];
}

/** The record as it stood after its first `count` weeks. */
export function firstWeeks(data: TreeData, count: number): TreeData {
	return {
		weeks: data.weeks.slice(0, count),
		repos: data.repos.map((r) => ({ ...r, rows: r.rows.filter(([week]) => week < count) })).filter((r) => r.rows.length > 0),
	};
}

export interface TreeModel {
	weeks: TreeWeek[];
	limbs: Limb[];
	clusters: Cluster[];
	step: number;
	height: number;
	/** Half the width of everything drawn. */
	spread: number;
	/** One tree with a shared trunk, or a grove where each repo stands alone. */
	kind: 'tree' | 'grove';
	fallen: number;
}

/** Small deterministic PRNG (mulberry32), seeded by string. */
export function rng(seed: string): () => number {
	let h = 1779033703 ^ seed.length;
	for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
	return () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The compact shape the page ships to the browser: public counts only. */
export function toTreeData(digests: WeeklyDigest[]): TreeData {
	const asc = [...digests].sort((a, b) => a.week_id.localeCompare(b.week_id));
	const seen = new Map<string, [number, number, number][]>();
	const weeks = asc.map((w, i): TreeWeek => {
		const fresh: string[] = [];
		const rows = [...w.repos].sort((a, b) => b.lines_added - a.lines_added);
		let merges = 0;
		for (const r of rows) {
			if (!seen.has(r.repo)) {
				seen.set(r.repo, []);
				fresh.push(r.repo);
			}
			const m = w.releases?.[r.repo]?.pr_merge_count ?? 0;
			merges += m;
			seen.get(r.repo)!.push([i, r.lines_added, m]);
		}
		return {
			id: w.week_id,
			start: w.week_start,
			end: w.week_end,
			lines: rows.reduce((n, r) => n + r.lines_added, 0),
			removed: rows.reduce((n, r) => n + r.lines_removed, 0),
			merges,
			lead: rows[0]?.lines_added ? rows[0].repo : null,
			leadLines: rows[0]?.lines_added ?? 0,
			fresh,
		};
	});
	return { weeks, repos: [...seen].map(([repo, rows]) => ({ repo, rows })) };
}

export function weekHeight(week: number, step: number): number {
	return TRUNK_BASE + week * step;
}

/** The trunk leans a little; limbs start on it, so both read this. */
export function trunkAt(y: number): Vec3 {
	return [Math.sin(y * 0.22) * 0.38, y, Math.cos(y * 0.17 + 1) * 0.3 - 0.16];
}

export function leafCount(lines: number): number {
	return lines > 0 ? Math.ceil(lines / LINES_PER_LEAF) : 0;
}

export function buildTree(data: TreeData): TreeModel {
	const n = data.weeks.length;
	const step = Math.min(MAX_STEP, CROWN_HEIGHT / Math.max(1, n));
	const maxLines = Math.max(1, ...data.repos.map((r) => r.rows.reduce((s, [, l]) => s + l, 0)));

	const limbs: Limb[] = [];
	const clusters: Cluster[] = [];
	data.repos.forEach(({ repo, rows }, i) => {
		const rand = rng(repo);
		const first = rows[0][0];
		const last = rows[rows.length - 1][0];
		const lines = rows.reduce((s, [, l]) => s + l, 0);
		const angle = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.3;
		const reach = 3.8 + 3.6 * Math.sqrt(lines / maxLines) + rand() * 1.6;
		const swirl = (rand() - 0.5) * 0.09;
		const base = trunkAt(weekHeight(first, step) - Math.min(0.9, step * 1.55));
		const at = (week: number): Vec3 => {
			const t = week - first + 1; // the limb leaves the trunk a week early
			const out = reach * (0.8 * (1 - Math.exp(-t / 3.2)) + 0.2 * Math.min(1, t / 14));
			const a = angle + swirl * t + Math.sin(t * 0.7 + i) * 0.06;
			const rise = weekHeight(week, step);
			const lift = Math.min(1, t);
			return [base[0] + Math.cos(a) * out, base[1] + (rise - base[1]) * lift, base[2] + Math.sin(a) * out];
		};
		const end = last + 0.6;
		const thick = 0.05 + 0.15 * Math.sqrt(lines / maxLines);
		const knots: Limb['knots'] = [];
		for (let w = first - 1; w <= end + 1e-6; w += 0.5) {
			const life = (w - first + 1) / (end - first + 1);
			knots.push({ week: Math.max(first - 0.5, w), pos: at(w), radius: thick * (1 - life) ** 0.8 + 0.028 });
		}
		limbs.push({ repo, first, last, angle, lines, knots, tip: knots[knots.length - 1].pos });
		for (const [week, l, merges] of rows) {
			const leaves = leafCount(l);
			clusters.push({ repo, limb: i, week, lines: l, merges, leaves, pos: at(week), radius: 0.34 + 0.165 * Math.cbrt(leaves) });
		}
	});

	return {
		weeks: data.weeks,
		limbs,
		clusters,
		step,
		height: weekHeight(n, step),
		spread: 9.8,
		kind: 'tree',
		fallen: leafCount(data.weeks.reduce((s, w) => s + w.removed, 0)),
	};
}

const GROVE_BASE = 1.5; // bare stem under a tree's first week
const GROVE_STEP = 0.4;

/** The same record with every repo planted on its own: height is how long it has been worked on. */
export function buildGrove(data: TreeData): TreeModel {
	const total = (rows: TreeData['repos'][number]['rows']): number => rows.reduce((s, [, l]) => s + l, 0);
	const maxLines = Math.max(1, ...data.repos.map((r) => total(r.rows)));
	const step = Math.min(GROVE_STEP, 10 / Math.max(1, data.weeks.length));
	const limbs: Limb[] = [];
	const clusters: Cluster[] = [];
	let height = GROVE_BASE;
	let spread = 1;
	data.repos.forEach(({ repo, rows }, i) => {
		const rand = rng(`grove:${repo}`);
		const [first, last, lines] = [rows[0][0], rows[rows.length - 1][0], total(rows)];
		const angle = i * GOLDEN_ANGLE;
		const out = 3.3 * Math.sqrt(i + 0.35);
		const lean = (rand() - 0.5) * 0.5;
		const at = (week: number): Vec3 => {
			const t = Math.max(0, week - first + 1);
			const y = t < 1 ? t * GROVE_BASE : GROVE_BASE + (t - 1) * step;
			return [Math.cos(angle) * out + Math.sin(y * 0.5 + i) * 0.16 + lean * y * 0.12, y, Math.sin(angle) * out + Math.cos(y * 0.45 + i) * 0.16];
		};
		const end = last + 0.6;
		const thick = 0.07 + 0.2 * Math.sqrt(lines / maxLines);
		const knots: Limb['knots'] = [];
		for (let w = first - 1; w <= end + 1e-6; w += 0.5) knots.push({ week: Math.max(first - 0.5, w), pos: at(w), radius: thick * (1 - (w - first + 1) / (end - first + 1)) ** 0.8 + 0.03 });
		limbs.push({ repo, first, last, angle, lines, knots, tip: knots[knots.length - 1].pos });
		for (const [week, l, merges] of rows) {
			const leaves = leafCount(l);
			const radius = 0.34 + 0.165 * Math.cbrt(leaves);
			const p = at(week);
			const a = week * GOLDEN_ANGLE + i;
			clusters.push({ repo, limb: i, week, lines: l, merges, leaves, pos: [p[0] + Math.cos(a) * radius * 0.4, p[1], p[2] + Math.sin(a) * radius * 0.4], radius });
			height = Math.max(height, p[1] + radius);
			spread = Math.max(spread, out + radius);
		}
	});
	return { weeks: data.weeks, limbs, clusters, step, height, spread, kind: 'grove', fallen: leafCount(data.weeks.reduce((s, w) => s + w.removed, 0)) };
}

/** Who carried the week, in words that stay true when nobody had half of it. */
export function weekNote(w: TreeWeek, nameOf: (repo: string) => string): string {
	if (!w.lead) return 'A quiet week.';
	return `${w.leadLines * 2 > w.lines ? 'Mostly' : 'Led by'} ${nameOf(w.lead)}.`;
}

export interface Leaf {
	pos: Vec3;
	/** Direction from the clump's centre: the shading normal, so a clump lights as one mass. */
	out: Vec3;
	size: number;
	week: number;
	cluster: number;
	/** 0 at the clump's heart, 1 at its skin. */
	depth: number;
	rand: number;
}

function onSphere(rand: () => number): Vec3 {
	const z = rand() * 2 - 1;
	const a = rand() * Math.PI * 2;
	const s = Math.sqrt(1 - z * z);
	return [s * Math.cos(a), z, s * Math.sin(a)];
}

/** Every leaf, clumped into a few tufts per cluster so big weeks read as foliage, not as balls. */
export function buildLeaves(model: TreeModel, linesScale = 1): Leaf[] {
	const out: Leaf[] = [];
	model.clusters.forEach((c, ci) => {
		const rand = rng(`${c.repo}:${c.week}`);
		const count = Math.ceil(c.leaves / linesScale);
		const tufts = Math.max(1, Math.round(Math.cbrt(c.leaves) * 0.9));
		const centres = Array.from({ length: tufts }, (_, k): Vec3 => {
			if (k === 0) return [0, 0, 0];
			const d = onSphere(rand);
			const r = c.radius * (0.45 + rand() * 0.45);
			return [d[0] * r, d[1] * r * 0.55, d[2] * r];
		});
		for (let i = 0; i < count; i++) {
			const centre = centres[i % tufts];
			const d = onSphere(rand);
			const depth = Math.cbrt(rand());
			const r = c.radius * (tufts === 1 ? 0.8 : 0.52) * depth;
			const off: Vec3 = [centre[0] + d[0] * r, centre[1] + d[1] * r * 0.72, centre[2] + d[2] * r];
			const len = Math.hypot(...off) || 1;
			out.push({
				pos: [c.pos[0] + off[0], c.pos[1] + off[1], c.pos[2] + off[2]],
				out: [off[0] / len * 0.5 + d[0] * 0.5, off[1] / len * 0.5 + d[1] * 0.5, off[2] / len * 0.5 + d[2] * 0.5],
				size: 0.16 + rand() * 0.11,
				week: c.week + rand() * 0.2, // starts with its week and is full grown when the week ends
				cluster: ci,
				depth,
				rand: rand(),
			});
		}
	});
	return out;
}

export function buildBerries(model: TreeModel): { pos: Vec3; week: number }[] {
	return model.clusters.flatMap((c) => {
		const rand = rng(`berry:${c.repo}:${c.week}`);
		return Array.from({ length: c.merges }, () => {
			const d = onSphere(rand);
			const r = c.radius * (0.35 + rand() * 0.6);
			return { pos: [c.pos[0] + d[0] * r, c.pos[1] + d[1] * r * 0.7, c.pos[2] + d[2] * r] as Vec3, week: c.week + 0.2 };
		});
	});
}

export interface FallenLeaf { pos: Vec3; size: number; week: number; rand: number }

/** Lines removed, scattered on the ground. `week` is an index into model.weeks plus a fraction. */
export function buildFallen(model: TreeModel, linesScale = 1): FallenLeaf[] {
	const rand = rng('fallen');
	return model.weeks.flatMap((w, week) =>
		Array.from({ length: Math.ceil(w.removed / (LINES_PER_LEAF * linesScale)) }, () => {
			const a = rand() * Math.PI * 2;
			const r = 1.1 + Math.sqrt(rand()) * (model.spread + 2.7);
			return { pos: [Math.cos(a) * r, 0.04 + rand() * 0.05, Math.sin(a) * r] as Vec3, size: 0.12 + rand() * 0.07, week: week + rand() * 0.2, rand: rand() };
		}),
	);
}
