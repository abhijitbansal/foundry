// stump.ts — the sawn face as geometry: one band per week, as wide as the week
// was busy, in its season's colour. The same record as the rings on /telemetry/.
import { BufferAttribute, BufferGeometry } from 'three';
import type { TreeModel } from './model';
import { ringWidths } from './rings';
import { hexToRgb, leafColor } from './season';

const SIDES = 72;
export const FACE = 317; // ringWidths' outer edge plus the bark, in its own units

/** Rings are never quite round. The weave fades to nothing at the bark, so the face meets the trunk. */
export const weave = (a: number, t: number): number => 1 + 0.03 * Math.sin(a * 3 + 1) * Math.sin(t * Math.PI);

/** Which week's ring lies under a point `r` (0 the heart, 1 the bark) out at angle `a`, or -1. */
export function ringAt(rings: { inner: number; outer: number }[], r: number, a = 0): number {
	let t = r;
	for (let i = 0; i < 4; i++) t = r / weave(a, Math.min(1, t)); // undo the weave
	const at = t * FACE;
	return rings.findIndex((ring, i) => at <= ring.outer && (i === 0 || at > ring.inner));
}

/** A flat disc of radius 1 in the xz plane. aBand: ring index, 0…1 across the band. */
export function buildFace(model: TreeModel): BufferGeometry {
	const pos: number[] = [];
	const col: number[] = [];
	const band: number[] = [];
	const idx: number[] = [];
	const add = (inner: number, outer: number, color: string, ring: number): void => {
		const start = pos.length / 3;
		const rgb = hexToRgb(color).map((c) => c / 255);
		for (let k = 0; k <= SIDES; k++) {
			const a = (k / SIDES) * Math.PI * 2;
			[inner, outer].forEach((r, edge) => {
				const wobble = weave(a, r / FACE);
				pos.push((Math.cos(a) * r * wobble) / FACE, 0, (Math.sin(a) * r * wobble) / FACE);
				col.push(...rgb);
				band.push(ring, edge);
			});
			if (k === SIDES) continue;
			const i = start + k * 2;
			idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
		}
	};
	const rings = ringWidths(model);
	add(0, rings[0]?.inner ?? FACE, '#6E5560', -1);
	rings.forEach((r, i) => add(r.inner, r.outer, leafColor(model.weeks[i].start), i));
	add(rings.at(-1)?.outer ?? 0, FACE, '#6E5560', -1);
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
	g.setAttribute('aColor', new BufferAttribute(new Float32Array(col), 3));
	g.setAttribute('aBand', new BufferAttribute(new Float32Array(band), 2));
	g.setIndex(idx);
	return g;
}
