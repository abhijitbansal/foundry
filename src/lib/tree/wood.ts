// wood.ts — trunk, limb and twig geometry as one merged tube mesh. Each
// vertex carries its ring centre and birth week, so the shader can grow the
// wood by swelling rings out of their centres.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { CUT_Y } from './timber';
import { rng, trunkAt, type TreeModel, type Vec3 } from './model';

interface Ring { pos: Vector3; radius: number; week: number }

class TubeBuilder {
	pos: number[] = [];
	nor: number[] = [];
	cen: number[] = [];
	week: number[] = [];
	idx: number[] = [];

	add(rings: Ring[], sides: number, flute = 0): void {
		if (rings.length < 2) return;
		const start = this.pos.length / 3;
		const side = new Vector3();
		const up = new Vector3();
		const tan = new Vector3();
		const ref = new Vector3(1, 0, 0);
		rings.forEach((r, i) => {
			tan.subVectors(rings[Math.min(i + 1, rings.length - 1)].pos, rings[Math.max(i - 1, 0)].pos).normalize();
			side.copy(ref).addScaledVector(tan, -ref.dot(tan)).normalize();
			ref.copy(side); // carry the frame along so the tube never twists
			up.crossVectors(tan, side);
			for (let k = 0; k < sides; k++) {
				const a = (k / sides) * Math.PI * 2;
				const lobes = 1 + flute * Math.max(0, 1 - r.pos.y / 1.6) * Math.cos(a * 5);
				const n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
				this.pos.push(r.pos.x + n.x * r.radius * lobes, r.pos.y + n.y * r.radius, r.pos.z + n.z * r.radius * lobes);
				this.nor.push(n.x, n.y, n.z);
				this.cen.push(r.pos.x, r.pos.y, r.pos.z);
				this.week.push(r.week);
			}
			if (i === 0) return;
			for (let k = 0; k < sides; k++) {
				const [a, b] = [start + (i - 1) * sides + k, start + (i - 1) * sides + ((k + 1) % sides)];
				this.idx.push(a, b, a + sides, b, b + sides, a + sides);
			}
		});
	}

	build(): BufferGeometry {
		const g = new BufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
		g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
		g.setAttribute('aCentre', new BufferAttribute(new Float32Array(this.cen), 3));
		g.setAttribute('aWeek', new BufferAttribute(new Float32Array(this.week), 1));
		g.setIndex(this.idx);
		return g;
	}
}

const v = (p: Vec3): Vector3 => new Vector3(p[0], p[1], p[2]);

export const KERF = 0.03; // half the width of the saw cut

export function trunkRadius(y: number, top: number): number {
	const up = Math.max(0, y);
	return 0.5 * (1 - up / top) ** 0.85 + 0.05 + 0.58 * Math.exp(-up * 1.5);
}

function trunkRings(model: TreeModel): Ring[] {
	const top = model.height + 0.5;
	const trunk: Ring[] = [];
	const ys: number[] = [];
	for (let y = -0.2; y <= top; y += 0.3) if (Math.abs(y - CUT_Y) > 0.1) ys.push(y);
	// Two rings hug the saw cut, so the gap between the halves is as thin as a blade.
	ys.push(CUT_Y - KERF, CUT_Y + KERF);
	for (const y of ys.sort((a, b) => a - b)) {
		trunk.push({ pos: v(trunkAt(y)), radius: trunkRadius(y, top), week: Math.max(-2, (y - 3.2) / model.step - 0.6) });
	}
	return trunk;
}

export function buildWood(model: TreeModel): BufferGeometry {
	const tubes = new TubeBuilder();
	if (model.kind === 'tree') tubes.add(trunkRings(model), 30, 0.2);

	for (const limb of model.limbs) {
		const curve = new CatmullRomCurve3(limb.knots.map((k) => v(k.pos)), false, 'centripetal');
		const n = limb.knots.length * 3;
		const rings: Ring[] = [];
		for (let i = 0; i <= n; i++) {
			const f = (i / n) * (limb.knots.length - 1);
			const a = limb.knots[Math.floor(f)];
			const b = limb.knots[Math.min(Math.ceil(f), limb.knots.length - 1)];
			const t = f - Math.floor(f);
			rings.push({ pos: curve.getPoint(i / n), radius: a.radius + (b.radius - a.radius) * t, week: a.week + (b.week - a.week) * t + 0.1 });
		}
		tubes.add(rings, 7);
	}

	for (const c of model.clusters) {
		if (c.leaves < 6) continue;
		const rand = rng(`twig:${c.repo}:${c.week}`);
		const from = v(c.pos);
		for (let i = 0; i < Math.min(9, 2 + Math.floor(Math.sqrt(c.leaves) / 4)); i++) {
			const a = rand() * Math.PI * 2;
			const r = c.radius * (0.6 + rand() * 0.3);
			const to = new Vector3(from.x + Math.cos(a) * r, from.y + (rand() * 0.6 - 0.05) * r, from.z + Math.sin(a) * r);
			const mid = from.clone().lerp(to, 0.5).add(new Vector3(0, r * 0.12, 0));
			tubes.add([{ pos: from, radius: 0.045, week: c.week }, { pos: mid, radius: 0.03, week: c.week + 0.05 }, { pos: to, radius: 0.012, week: c.week + 0.1 }], 4);
		}
	}
	return tubes.build();
}
