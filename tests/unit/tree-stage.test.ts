import { describe, expect, it, vi } from 'vitest';
import { loadTreeData } from '../../src/lib/tree/data';
import { settleLabels } from '../../src/lib/tree/labels';
import { createLoop } from '../../src/lib/tree/loop';
import { buildFallen, buildGrove, buildTree, leafCount, weekNote, type TreeWeek } from '../../src/lib/tree/model';
import { ringWidths } from '../../src/lib/tree/rings';
import { chipColor, luminance } from '../../src/lib/tree/season';
import { createGrowth, lapse, readingIndex } from '../../src/lib/tree/growth';

const data = loadTreeData();

describe('createLoop', () => {
	/** A browser that, like the real one, keeps pending frames while hidden. */
	function browser() {
		const pending = new Map<number, (ms: number) => void>();
		let next = 1;
		return {
			raf: (cb: (ms: number) => void) => { pending.set(next, cb); return next++; },
			cancel: (id: number) => { pending.delete(id); },
			frame: (ms: number) => { const now = [...pending.values()]; pending.clear(); now.forEach((cb) => cb(ms)); },
		};
	}
	it('renders once a frame however often the tab is hidden and shown', () => {
		const b = browser();
		const draw = vi.fn();
		const loop = createLoop(draw, b.raf, b.cancel);
		loop.setVisible(true);
		for (let i = 0; i < 5; i++) { loop.setHidden(true); loop.setHidden(false); }
		b.frame(16);
		b.frame(32);
		expect(draw).toHaveBeenCalledTimes(2);
		expect(draw.mock.calls[1][1]).toBeCloseTo(0.016);
	});
	it('stays stopped while the GPU is lost, whatever else happens', () => {
		const b = browser();
		const draw = vi.fn();
		const loop = createLoop(draw, b.raf, b.cancel);
		loop.setVisible(true);
		loop.setBlocked(true);
		loop.setVisible(false);
		loop.setVisible(true);
		b.frame(16);
		expect(draw).not.toHaveBeenCalled();
		loop.setBlocked(false);
		b.frame(32);
		expect(draw).toHaveBeenCalledOnce();
	});
});

describe('settleLabels', () => {
	const bounds = { width: 600, top: 40, bottom: 400 };
	it('moves a label off another one, and hides it when there is no room', () => {
		const [a, b] = settleLabels([{ x: 300, y: 200, w: 80 }, { x: 310, y: 205, w: 80 }], bounds);
		expect(a).toEqual({ x: 300, y: 200 });
		expect(Math.abs(b!.y - a!.y)).toBeGreaterThanOrEqual(28);
		expect(settleLabels([{ x: 300, y: 10, w: 80 }], bounds)).toEqual([null]);
	});
	it('keeps labels inside the frame and honours the cap', () => {
		const spots = settleLabels([{ x: -50, y: 100, w: 80 }, null, { x: 300, y: 300, w: 80 }], { ...bounds, max: 1 });
		expect(spots).toEqual([{ x: 52, y: 100 }, null, null]);
	});
});

describe('buildGrove', () => {
	const grove = buildGrove(data);
	it('holds the same record as the tree: same leaves, repos and merges', () => {
		const tree = buildTree(data);
		const sum = (m: typeof tree, k: 'leaves' | 'merges') => m.clusters.reduce((n, c) => n + c[k], 0);
		expect(grove.limbs.map((l) => l.repo)).toEqual(tree.limbs.map((l) => l.repo));
		expect(sum(grove, 'leaves')).toBe(sum(tree, 'leaves'));
		expect(sum(grove, 'merges')).toBe(sum(tree, 'merges'));
	});
	it('stands every tree on the ground, inside the spread', () => {
		for (const l of grove.limbs) expect(l.knots[0].pos[1]).toBeCloseTo(0);
		for (const c of grove.clusters) expect(Math.hypot(c.pos[0], c.pos[2])).toBeLessThan(grove.spread + 1);
	});
	it('grows taller the longer a repo runs', () => {
		const span = (l: (typeof grove.limbs)[number]) => l.last - l.first;
		const [short, long] = [...grove.limbs].sort((a, b) => span(a) - span(b)).filter((_, i, all) => i === 0 || i === all.length - 1);
		expect(long.tip[1]).toBeGreaterThan(short.tip[1]);
	});
});

describe('captions and colours', () => {
	const week = (lines: number, leadLines: number): TreeWeek => ({ id: 'x', start: '', end: '', lines, removed: 0, merges: 0, lead: leadLines ? 'a' : null, leadLines, fresh: [] });
	it('says "mostly" only when one repo had more than half', () => {
		expect(weekNote(week(100, 51), String)).toBe('Mostly a.');
		expect(weekNote(week(100, 50), String)).toBe('Led by a.');
		expect(weekNote(week(0, 0), String)).toBe('A quiet week.');
	});
	it('keeps ink readable on a week chip all year', () => {
		const ink = luminance('#14203A');
		for (let d = 0; d < 365; d++) {
			const iso = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
			expect((luminance(chipColor(iso)) + 0.05) / (ink + 0.05), iso).toBeGreaterThanOrEqual(4.5);
		}
	});
	it('finishes every fallen leaf and ring inside the record', () => {
		const tree = buildTree(data);
		expect(buildFallen(tree)).toHaveLength(data.weeks.reduce((n, w) => n + leafCount(w.removed), 0));
		const rings = ringWidths(data);
		rings.forEach((r, i) => expect(r.inner).toBeCloseTo(i ? rings[i - 1].outer : 14));
		expect(rings.at(-1)!.outer).toBeCloseTo(300);
	});
});

describe('stage time', () => {
	it('grows from nothing to everything', () => {
		expect(lapse(0, 25)).toBe(0);
		expect(lapse(99, 25)).toBe(25);
		expect(lapse(2, 25)).toBeLessThan(lapse(3, 25));
	});
	it('reads the last article above the line', () => {
		expect(readingIndex([500, 900], 400)).toBeNull();
		expect(readingIndex([-600, 100, 700], 400)).toBe(1);
	});
});
