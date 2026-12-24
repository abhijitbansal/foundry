// rings.ts — the record as a cut trunk: one growth ring per week, as thick
// as the week was busy, in the colour of its season. Build-time SVG.
import { rng, type TreeData } from './model';
import { leafColor, mix } from './season';

const R = 300;
const HEART = 14;
const TILT = 0.66; // how far the cut face leans away
const DEPTH = 96; // bark showing under it
const f = (n: number): string => n.toFixed(1);

export interface Ring { id: string; inner: number; outer: number; lines: number }

/** Ring widths follow the square root of the lines, so a huge week is wide but not everything. */
export function ringWidths(data: Pick<TreeData, 'weeks'>): Ring[] {
	const weight = data.weeks.map((w) => Math.sqrt(w.lines) + 12);
	const total = weight.reduce((a, b) => a + b, 0) || 1;
	let r = HEART;
	return data.weeks.map((w, i) => {
		const inner = r;
		r += (weight[i] / total) * (R - HEART);
		return { id: w.id, inner, outer: r, lines: w.lines };
	});
}

export function buildRings(data: TreeData, labels: string[]): string {
	const rand = rng('rings');
	const waves = [2, 3, 5, 9].map((k) => ({ k, a: (rand() * 0.034) / Math.sqrt(k), p: rand() * 6.28 }));
	const outline = (r: number, twist: number): string => {
		const pts = Array.from({ length: 90 }, (_, i) => {
			const t = (i / 90) * Math.PI * 2;
			const k = r * (1 + waves.reduce((s, w) => s + w.a * Math.sin(w.k * t + w.p + twist), 0));
			return `${f(Math.cos(t) * k)} ${f(Math.sin(t) * k)}`;
		});
		return `M${pts.join('L')}Z`;
	};
	const rings = ringWidths(data).map((ring, i) => ({ ...ring, i })).reverse().map((ring) => {
		const color = leafColor(data.weeks[ring.i].start);
		const title = `${labels[ring.i]}: ${ring.lines.toLocaleString('en-US')} lines`;
		return `<path class="ring" d="${outline(ring.outer, ring.i * 0.012)}" fill="${color}" stroke="${mix(color, '#3E2C38', 0.55)}" stroke-width="1.4"><title>${title}</title></path>`;
	});
	const crack = `<path d="M6 -3L${R * 0.62} -26L${R * 1.02} -34L${R * 0.6} -18Z" fill="#3E2C38" pointer-events="none"/>`;
	// The cut face lies tilted; the bark under it is the same outline, stacked down.
	const face = (y: number): string => `transform="translate(0 ${y}) scale(1 ${TILT})"`;
	const bark = Array.from({ length: DEPTH / 4 + 1 }, (_, i) => {
		const down = DEPTH - i * 4;
		return `<path ${face(down)} d="${outline(R + 17 + down * 0.05, 0.3)}" fill="${mix('#6E5560', '#2C2233', 0.25 + 0.45 * (down / DEPTH) + (i % 3) * 0.05)}"/>`;
	});
	const h = (R + 26) * TILT;
	return `<svg class="fy-rings" viewBox="-336 ${f(-h)} 672 ${f(h * 2 + DEPTH)}" role="img" aria-label="A cut trunk with ${data.weeks.length} growth rings, one a week. The widest rings are the weeks with the most lines added.">${bark.join('')}<g ${face(0)}><path d="${outline(R + 17, 0.3)}" fill="var(--fy-wood)"/>${rings.join('')}<circle r="${HEART}" fill="#6E5560"/>${crack}</g></svg>`;
}
