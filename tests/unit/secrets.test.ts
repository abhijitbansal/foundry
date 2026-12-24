import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiToolingProjects, appsProjects, foundationProjects } from '../../src/data/projects';
import { llmsText, treeText, typedTree } from '../../src/lib/machine';
import { found, isFound, listenForWords, MACHINE_WORD, onFound, onWord, seasonDate, SECRETS, wordIn } from '../../src/lib/secrets';
import { loadTreeData } from '../../src/lib/tree/data';
import { createGrowth } from '../../src/lib/tree/growth';
import { buildTree, firstWeeks } from '../../src/lib/tree/model';
import { ringWidths } from '../../src/lib/tree/rings';
import { FACE, ringAt, weave } from '../../src/lib/tree/stump';
import { createTimber, fallAt, type TimberPhase } from '../../src/lib/tree/timber';

const data = loadTreeData();
const n = data.weeks.length;

describe('typed words', () => {
	it('are found at the end of a run of typing, and nowhere else', () => {
		expect(wordIn('xxtimber')).toBe('timber');
		expect(wordIn('timbe')).toBeNull();
		expect(wordIn('plansx')).toBeNull();
		expect(seasonDate('fall')).toBe(seasonDate('autumn'));
	});
	it('ignore text fields', () => {
		const heard = vi.fn();
		listenForWords();
		onWord(heard);
		const type = (on: EventTarget, word: string) => [...word].forEach((key) => on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
		type(document.body.appendChild(document.createElement('textarea')), 'timber');
		expect(heard).not.toHaveBeenCalled();
		type(document.body, 'timber');
		expect(heard).toHaveBeenCalledTimes(1);
		expect(heard).toHaveBeenCalledWith('timber');
	});
});

describe('finds', () => {
	beforeEach(() => sessionStorage.clear());
	it('count once', () => {
		const told = vi.fn();
		onFound(told);
		found('flock');
		found('flock');
		expect(isFound('flock')).toBe(true);
		expect(told).toHaveBeenCalledOnce();
	});
	it('are the seven the footer promises, and no hint gives away the machine word', () => {
		expect(new Set(SECRETS.map((s) => s.id)).size).toBe(7);
		for (const s of SECRETS) expect(`${s.hint} ${s.found} ${s.id}`.toLowerCase()).not.toContain(MACHINE_WORD);
	});
});

describe('felling', () => {
	it('saws, falls, waits to be planted, and grows back whole', () => {
		const seen: TimberPhase[] = [];
		const t = createTimber(n, (p) => seen.push(p));
		const run = (s: number) => { let f = t.step(0); for (let i = 0; i < s * 60; i++) f = t.step(1 / 60); return f; };
		t.cut();
		expect(run(10)).toEqual({ cut: true, fell: 1, look: 1, week: null });
		t.plant();
		const young = run(0.5);
		expect(young.cut).toBe(false);
		expect(young.week).toBeGreaterThan(0);
		expect(young.week).toBeLessThan(n / 2);
		run(10);
		expect(seen).toEqual(['sawing', 'falling', 'down', 'growing', 'standing']);
	});
	it('lands and stays down', () => {
		expect(fallAt(0)).toBe(0);
		expect(fallAt(9)).toBeCloseTo(1);
	});
	it('names the ring under a point', () => {
		const rings = ringWidths(data);
		expect(ringAt(rings, 0)).toBe(0);
		expect(ringAt(rings, 1.2)).toBe(-1);
		// Points on the face as it is drawn, weave and all.
		for (let a = 0; a < 6.3; a += 0.3) rings.forEach((r, i) => {
			const t = (r.inner + r.outer) / 2 / FACE;
			expect(ringAt(rings, t * weave(a, t), a)).toBe(i);
		});
	});
});

describe('createGrowth', () => {
	const settle = (g: ReturnType<typeof createGrowth>, s = 9) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };
	it('keeps the slider on the chosen week while the tree catches up', () => {
		const g = createGrowth(25);
		settle(g);
		for (let i = 0; i < 10; i++) { g.choose(g.slider - 1); g.step(0.1); }
		expect(g.slider).toBe(15);
	});
	it('opens growing even with the first article under the line, and says so', () => {
		const g = createGrowth(25);
		g.read(25);
		expect(g.playing).toBe(true);
		settle(g);
		expect([g.playing, Math.round(g.week)]).toEqual([false, 25]);
	});
	it('lets a small scroll pass, and goes back to the reader after a replay', () => {
		const g = createGrowth(25);
		g.read(9);
		g.choose(5);
		g.read(9);
		expect(g.slider).toBe(5);
		g.toggle();
		settle(g, 14);
		expect(Math.round(g.week)).toBe(9);
	});
});

describe('for machines', () => {
	const projects = [...appsProjects, ...aiToolingProjects, ...foundationProjects];
	const text = llmsText(data, [{ title: 'All', projects }]);
	it('names every project and the word', () => {
		for (const p of projects) expect(text).toContain(p.name);
		expect(text).toContain(MACHINE_WORD);
	});
	it('never links the source of a private repo', () => {
		for (const repo of ['cubby', 'doc-scan', 'floorprint', 'purix', ...projects.filter((p) => p.private).map((p) => p.repo)]) expect(text).not.toMatch(new RegExp(`github\\.com/abhijitbansal/${repo}[\\s,)]`));
		expect(text).toContain('source https://github.com/abhijitbansal/'); // so the check above has something to miss
	});
	it('draws one row a week, newest first', () => {
		const rows = typedTree(data).split('\n');
		expect(rows).toHaveLength(n + 3);
		expect(rows[0]).toContain(data.weeks[n - 1].id);
		expect(treeText(data).split('\n').every((l) => l.length < 100)).toBe(true);
	});
});

describe('firstWeeks', () => {
	it('is the record as it stood, and still grows', () => {
		const young = firstWeeks(data, 3);
		expect(young.weeks).toHaveLength(3);
		expect(young.repos.every((r) => r.rows.every(([w]) => w < 3))).toBe(true);
		expect(buildTree(young).limbs.length).toBeGreaterThan(0);
	});
});

describe('next Monday', () => {
	it('a new week and a new repo reach the tree, the rings and the text without a code change', () => {
		const week = { ...data.weeks[n - 1], id: '2027-W01', start: '2027-01-04', end: '2027-01-10', lines: 1200, lead: 'brand-new' };
		const [, ...rest] = data.repos[0].rows[0];
		const next = { weeks: [...data.weeks, week], repos: [...data.repos, { ...data.repos[0], repo: 'brand-new', rows: [[n, ...rest]] }] } as typeof data;
		const before = buildTree(data);
		const after = buildTree(next);
		expect(after.limbs.length).toBe(before.limbs.length + 1);
		expect(after.step).toBeLessThan(before.step); // the crown keeps its height; weeks sit closer
		expect(ringWidths(next)).toHaveLength(n + 1);
		expect(typedTree(next).split('\n')[0]).toMatch(/2027-W01 +1,200 +brand-new/);
	});
});
