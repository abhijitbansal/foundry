import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { WeeklyDigest } from '../../src/lib/weekly.types';
import { buildBerries, buildLeaves, buildTree, leafCount, LINES_PER_LEAF, toTreeData, weekHeight } from '../../src/lib/tree/model';
import { climbAt, screenOfCanopy, screenOfWeek, trackScreens } from '../../src/lib/tree/climb';
import { dayOfYear, leafColor, skyColor } from '../../src/lib/tree/season';

const dir = resolve(__dirname, '../../data/weekly');
const real = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as WeeklyDigest);

function digest(id: string, start: string, repos: [string, number, number?][], removed = 0): WeeklyDigest {
	return {
		week_id: id, week_start: start, week_end: start, generated_at: '', highlights: null,
		repos: repos.map(([repo, lines_added]) => ({ repo, sessions: 1, lines_added, lines_removed: removed, top_tool: null, top_model: null })),
		heatmap: { timezone: 'EST', weekday_labels: [], cells: [] },
		releases: Object.fromEntries(repos.map(([repo, , m]) => [repo, { pr_merge_count: m ?? 0, pr_titles: ['SECRET'], release_count: 0, release_tags: null }])),
	};
}

describe('toTreeData', () => {
	const d = toTreeData([digest('2026-W28', '2026-07-06', [['b', 900, 2], ['a', 100]]), digest('2026-W27', '2026-06-29', [['a', 500]], 30)]);

	it('orders weeks oldest first and names the repos that start in each', () => {
		expect(d.weeks.map((w) => [w.id, w.lines, w.lead, w.fresh])).toEqual([['2026-W27', 500, 'a', ['a']], ['2026-W28', 1000, 'b', ['b']]]);
	});
	it('carries counts only, never pull request titles', () => {
		expect(JSON.stringify(d)).not.toContain('SECRET');
		expect(d.repos).toEqual([{ repo: 'a', rows: [[0, 500, 0], [1, 100, 0]] }, { repo: 'b', rows: [[1, 900, 2]] }]);
	});
	it('has no lead in a week with no lines', () => {
		expect(toTreeData([digest('2026-W27', '2026-06-29', [['a', 0]])]).weeks[0].lead).toBeNull();
	});
});

describe('buildTree', () => {
	const data = toTreeData(real);
	const tree = buildTree(data);

	it('is deterministic', () => {
		expect(buildTree(data)).toEqual(tree);
		expect(buildLeaves(tree)).toEqual(buildLeaves(tree));
	});
	it('puts every cluster at the height of its week: height is time', () => {
		for (const c of tree.clusters) expect(c.pos[1]).toBeCloseTo(weekHeight(c.week, tree.step), 5);
	});
	it('draws one leaf per 100 lines and one berry per merge', () => {
		const lines = tree.clusters.reduce((n, c) => n + leafCount(c.lines), 0);
		expect(buildLeaves(tree)).toHaveLength(lines);
		expect(buildBerries(tree)).toHaveLength(data.weeks.reduce((n, w) => n + w.merges, 0));
		expect(leafCount(0)).toBe(0);
		expect(leafCount(1)).toBe(1);
		expect(leafCount(LINES_PER_LEAF * 3)).toBe(3);
	});
	it('gives a repo nobody has laid out by hand a limb of its own', () => {
		const more = buildTree(toTreeData([...real, digest('9999-W01', '2026-12-21', [['brand-new', 10]])]));
		expect(more.limbs.at(-1)).toMatchObject({ repo: 'brand-new', first: more.weeks.length - 1 });
		for (const k of more.limbs.at(-1)!.knots) expect(k.pos.every(Number.isFinite)).toBe(true);
	});
	it('stops growing taller and packs weeks closer as years accrue', () => {
		const years = Array.from({ length: 150 }, (_, i) => digest(`20${26 + Math.floor(i / 50)}-W${String((i % 50) + 1).padStart(2, '0')}`, '2027-01-04', [['a', 1000]]));
		expect(buildTree(toTreeData(years)).height).toBeLessThan(20);
	});
	it('survives an empty record', () => {
		expect(buildTree(toTreeData([]))).toMatchObject({ limbs: [], clusters: [], fallen: 0 });
	});
	it('never grows a limb for the card-only fork', () => {
		expect(tree.limbs.map((l) => l.repo)).not.toContain('orca-local');
	});
});

describe('climbAt', () => {
	const n = 25;
	it('arrives on the whole tree, rewinds to nothing, then regrows to all of it', () => {
		expect(climbAt(0, n)).toMatchObject({ week: n, wide: 1, phase: 'arrival' });
		expect(climbAt(1, n)).toMatchObject({ week: 0, wide: 0, phase: 'climb' });
		expect(climbAt(screenOfWeek(9), n).week).toBeCloseTo(10, 5);
		expect(climbAt(screenOfCanopy(n), n)).toMatchObject({ week: n, wide: 1, phase: 'canopy' });
	});
	it('never jumps between neighbouring scroll positions', () => {
		let prev = climbAt(0, n);
		for (let s = 0.01; s < trackScreens(n); s += 0.01) {
			const c = climbAt(s, n);
			expect(Math.abs(c.week - prev.week)).toBeLessThan(0.7);
			expect(Math.abs(c.yaw - prev.yaw)).toBeLessThan(0.06);
			expect(Math.abs(c.wide - prev.wide)).toBeLessThan(0.05);
			prev = c;
		}
	});
	it('reaches the canopy before the track runs out', () => {
		expect(screenOfCanopy(n)).toBeLessThan(trackScreens(n) - 1);
	});
});

describe('season colours', () => {
	it('gives every day of the year a leaf and a sky, joined up at new year', () => {
		for (let d = 0; d < 366; d++) {
			const iso = new Date(Date.UTC(2028, 0, 1 + d)).toISOString().slice(0, 10);
			expect(leafColor(iso)).toMatch(/^#[0-9A-F]{6}$/);
			expect(skyColor(iso, 'dark')).toMatch(/^#[0-9A-F]{6}$/);
		}
		expect(dayOfYear('2026-01-01')).toBe(0);
		expect(leafColor('2026-01-01')).toBe('#E9F2F8');
	});
});
