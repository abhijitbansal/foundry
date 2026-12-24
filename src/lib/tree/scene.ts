// scene.ts — the three.js half of the tree. Knows nothing about the DOM
// beyond its canvas; mount.ts drives it from scroll and pointer.
import {
	BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, IcosahedronGeometry, InstancedBufferAttribute,
	InstancedBufferGeometry, Mesh, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import type { ClimbState } from './climb';
import { buildBerries, buildFallen, buildLeaves, rng, trunkAt, weekHeight, type TreeModel, type Vec3 } from './model';
import { dayOfYear, hexToRgb, leafColor, skyColor } from './season';
import { AIR_FRAG, AIR_VERT, BERRY_FRAG, BERRY_VERT, BIRD_FRAG, BIRD_VERT, FACE_FRAG, FACE_VERT, GROUND_FRAG, GROUND_VERT, LEAF_FRAG, LEAF_VERT, WOOD_FRAG, WOOD_VERT } from './shaders';
import { ringWidths } from './rings';
import { buildFace, ringAt } from './stump';
import { CUT_Y } from './timber';
import { buildWood, KERF, trunkRadius } from './wood';

type Theme = 'light' | 'dark';

/** Fixed ways to frame a tree that is not being climbed. */
export type Shot = 'whole' | 'grove' | 'low';

export interface Frame {
	state: ClimbState;
	/** Set on framed stages; the home climb leaves it out. */
	shot?: Shot;
	time: number;
	dt: number;
	/** Extra yaw from dragging. */
	turn: number;
	/** Where the tree sits across the canvas, 0…1. */
	anchorX: number;
	/** Fraction of canvas height the tree is lifted by (phones: text sits below). */
	liftY: number;
	hot: number;
	gust: number;
	regrow: number;
	bare: number;
	/** Seconds since the birds left, or -1. */
	flock: number;
	/** A date whose weather replaces the week's own. */
	weather: string | null;
	gold: number;
	/** Home page only: the felling (timber.ts), and the ring being read. */
	timber?: { cut: boolean; fell: number; look: number; ring: number };
}

const FOV = 30;
const AIR = 300;
const BIRDS = 40;

/** A pointed leaf, folded a little along its midrib. */
function leafShape(): { position: Float32Array; normal: Float32Array; index: number[] } {
	const p = [0, -0.9, 0, 0.42, -0.1, 0.16, 0, 1, 0, -0.42, -0.1, 0.16, 0, 0, 0];
	const n = [0, 0, 1, 0.35, 0, 0.94, 0, 0, 1, -0.35, 0, 0.94, 0, 0, 1];
	return { position: new Float32Array(p), normal: new Float32Array(n), index: [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4] };
}

interface LeafRow { pos: Vec3; out: Vec3; size: number; week: number; depth: number; rand: number; cluster: number; color: string }

function leafGeometry(rows: LeafRow[]): InstancedBufferGeometry {
	const g = new InstancedBufferGeometry();
	const shape = leafShape();
	g.setAttribute('position', new BufferAttribute(shape.position, 3));
	g.setAttribute('normal', new BufferAttribute(shape.normal, 3));
	g.setIndex(shape.index);
	const pos = new Float32Array(rows.length * 3);
	const out = new Float32Array(rows.length * 3);
	const col = new Float32Array(rows.length * 3);
	const meta = new Float32Array(rows.length * 4);
	const clu = new Float32Array(rows.length);
	rows.forEach((r, i) => {
		pos.set(r.pos, i * 3);
		out.set(r.out, i * 3);
		col.set(hexToRgb(r.color).map((c) => c / 255), i * 3);
		meta.set([r.size, r.week, r.depth, r.rand], i * 4);
		clu[i] = r.cluster;
	});
	g.setAttribute('iPos', new InstancedBufferAttribute(pos, 3));
	g.setAttribute('iOut', new InstancedBufferAttribute(out, 3));
	g.setAttribute('iColor', new InstancedBufferAttribute(col, 3));
	g.setAttribute('iMeta', new InstancedBufferAttribute(meta, 4));
	g.setAttribute('iCluster', new InstancedBufferAttribute(clu, 1));
	g.instanceCount = rows.length;
	return g;
}

function canopyRows(model: TreeModel): LeafRow[] {
	const colors = model.weeks.map((w) => leafColor(w.start));
	return buildLeaves(model).map((l) => ({ ...l, color: colors[model.clusters[l.cluster].week] }));
}

/** Lines removed lie on the ground, in the colours of the week they fell. */
function fallenRows(model: TreeModel): LeafRow[] {
	const colors = model.weeks.map((w) => leafColor(w.start));
	return buildFallen(model).map((l) => ({ ...l, out: [0, 1, 0], depth: 1, cluster: -9, color: colors[Math.floor(l.week)] }));
}

function smooth(uniforms: { value: number }, to: number, k: number): void {
	uniforms.value += (to - uniforms.value) * k;
}

export class TreeScene {
	readonly model: TreeModel;
	/** Current sky, as a CSS colour: the page paints it behind the canvas. */
	sky = '#B9C9D8';
	private renderer: WebGLRenderer;
	private scene = new Scene();
	private camera = new PerspectiveCamera(FOV, 1, 0.5, 260);
	private focus = new Vector3(0, 8, 0);
	private w = 1;
	private h = 1;
	private theme: Theme = 'light';
	private painted = false;
	private faces: Mesh[] = [];
	private birds?: Mesh;
	private u = {
		uSky: { value: new Color() }, uShade: { value: new Color() }, uNight: { value: 0 }, uWeek: { value: 0 }, uWeeks: { value: 1 },
		uTime: { value: 0 }, uGust: { value: 0 }, uRegrow: { value: 1 }, uBare: { value: 0 }, uHot: { value: -1 },
		uSun: { value: new Vector3(-0.52, 0.74, 0.42).normalize() }, uWood: { value: new Color() }, uShadowColor: { value: new Color() },
		uGround: { value: new Color() }, uBerry: { value: new Color() }, uAirColor: { value: new Color() }, uAir: { value: 0 },
		uSpeed: { value: 1 }, uGold: { value: 0 }, uGoldColor: { value: new Color() }, uFlock: { value: -1 }, uCrown: { value: 1 },
		uCut: { value: 0 }, uFell: { value: 0 }, uCutY: { value: CUT_Y }, uFall: { value: new Vector2(1, 0) }, uRing: { value: -1 }, uFace: { value: new Vector4() },
		uPx: { value: 1 }, uFocus: { value: this.focus }, uHaze: { value: 24 },
	};

	constructor(canvas: HTMLCanvasElement, model: TreeModel) {
		this.model = model;
		this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
		this.u.uWeeks.value = model.weeks.length;
		this.build();
	}

	private material(vertexShader: string, fragmentShader: string, shadow = false, extra = {}): ShaderMaterial {
		return new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.u, uShadow: { value: shadow ? 1 : 0 } }, side: DoubleSide, ...extra });
	}

	private add(object: Mesh | Points): void {
		object.frustumCulled = false;
		this.scene.add(object);
	}

	private build(): void {
		const leaves = leafGeometry(canopyRows(this.model));
		const wood = buildWood(this.model);
		this.add(new Mesh(wood, this.material(WOOD_VERT, WOOD_FRAG)));
		this.add(new Mesh(wood, this.material(WOOD_VERT, WOOD_FRAG, true)));
		this.add(new Mesh(leaves, this.material(LEAF_VERT, LEAF_FRAG)));
		this.add(new Mesh(leaves, this.material(LEAF_VERT, LEAF_FRAG, true)));
		this.add(new Mesh(leafGeometry(fallenRows(this.model)), this.fallenMaterial()));

		if (this.model.kind === 'tree') this.buildFaces();
		this.buildBirds();

		const ground = new CircleGeometry(120, 64).rotateX(-Math.PI / 2);
		this.add(new Mesh(ground, this.material(GROUND_VERT, GROUND_FRAG)));

		const berries = buildBerries(this.model);
		const ball = new IcosahedronGeometry(1, 1);
		const bg = new InstancedBufferGeometry();
		bg.setAttribute('position', ball.getAttribute('position'));
		bg.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(berries.flatMap((b) => b.pos)), 3));
		bg.setAttribute('iWeek', new InstancedBufferAttribute(new Float32Array(berries.map((b) => b.week)), 1));
		bg.instanceCount = berries.length;
		this.add(new Mesh(bg, this.material(BERRY_VERT, BERRY_FRAG)));

		const rand = rng('air');
		const air = new BufferGeometry();
		air.setAttribute('position', new BufferAttribute(new Float32Array(AIR * 3), 3));
		air.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: AIR * 4 }, rand), 4));
		this.add(new Points(air, this.material(AIR_VERT, AIR_FRAG, false, { transparent: true, depthWrite: false })));
	}

	/** The sawn faces, hidden until the saw has been through. */
	private buildFaces(): void {
		const y = CUT_Y - KERF;
		const [x, , z] = trunkAt(y);
		this.u.uFace.value.set(x, y, z, trunkRadius(y, this.model.height + 0.5));
		const disc = buildFace(this.model);
		this.faces = [0, 1].map((top) => new Mesh(disc, this.material(FACE_VERT, FACE_FRAG, false)));
		this.faces.forEach((f, top) => {
			(f.material as ShaderMaterial).uniforms.uTop = { value: top };
			f.visible = false;
			this.add(f);
		});
	}

	private buildBirds(): void {
		const g = new InstancedBufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0.45, 0, 0, -0.35, 1, 0, -0.2, 0, 0, 0.45, -1, 0, -0.2, 0, 0, -0.35]), 3));
		g.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({ length: BIRDS * 4 }, rng('birds')), 4));
		g.instanceCount = BIRDS;
		this.birds = new Mesh(g, this.material(BIRD_VERT, BIRD_FRAG));
		this.birds.visible = false;
		this.add(this.birds);
		this.u.uCrown.value = this.model.height;
	}

	/** Leaves already on the ground ignore the gust and the bare-tree view. */
	private fallenMaterial(): ShaderMaterial {
		const m = this.material(LEAF_VERT, LEAF_FRAG);
		Object.assign(m.uniforms, { uGust: { value: 0 }, uRegrow: { value: 1 }, uBare: { value: 0 }, uCut: { value: 0 } });
		return m;
	}

	resize(width: number, height: number, dpr: number): void {
		this.w = width;
		this.h = height;
		this.renderer.setPixelRatio(dpr);
		this.renderer.setSize(width, height, false);
		this.u.uPx.value = height * dpr / (2 * Math.tan((FOV * Math.PI) / 360));
	}

	setTheme(theme: Theme, ground: string): void {
		const dark = theme === 'dark';
		this.theme = theme;
		this.u.uNight.value = dark ? 1 : 0;
		this.setColor(this.u.uGround.value, ground);
		this.setColor(this.u.uShade.value, dark ? '#1B2350' : '#3E4C86');
		this.setColor(this.u.uWood.value, dark ? '#7D6A78' : '#6E5560');
		this.setColor(this.u.uBerry.value, '#E0263C');
		this.setColor(this.u.uGoldColor.value, leafColor('2026-10-17'));
	}

	private setColor(c: Color, hex: string): void {
		const [r, g, b] = hexToRgb(hex);
		c.setRGB(r / 255, g / 255, b / 255, 'srgb-linear'); // stored raw; see shaders.ts
	}

	private paintSeason(week: number, dt: number, weather: string | null): void {
		const weeks = this.model.weeks;
		const w = weeks[Math.min(weeks.length - 1, Math.max(0, Math.floor(week - 0.001)))];
		if (!w) return;
		const date = weather ?? w.start;
		const target = new Color();
		this.setColor(target, skyColor(date, this.theme));
		// The first frame takes the season's colours outright; later ones drift to them.
		const ease = (rate: number): number => (this.painted ? 1 - Math.exp(-dt * rate) : 1);
		this.u.uSky.value.lerp(target, ease(5.6));
		const { r, g, b } = this.u.uSky.value;
		this.sky = `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(',')})`;
		this.u.uShadowColor.value.copy(this.u.uGround.value).lerp(this.u.uShade.value, this.theme === 'dark' ? 0.5 : 0.24);

		const day = dayOfYear(date);
		const winter = day > 334 || day < 65;
		const falling = day > 265 && !winter;
		const petals = day >= 65 && day < 125;
		this.setColor(target, winter ? '#FFFFFF' : leafColor(date));
		this.u.uAirColor.value.lerp(target, ease(3));
		smooth(this.u.uAir, winter || weather ? 1 : falling || petals ? 0.45 : 0.12, ease(3));
		this.painted = true;
		this.u.uSpeed.value = winter ? 1.5 : 1.1;
	}

	private place(dist: number, lookY: number, eyeY: number, yaw: number): void {
		this.focus.set(0, lookY, 0);
		this.camera.aspect = this.w / this.h;
		this.camera.position.set(Math.sin(yaw) * dist, Math.max(0.9, eyeY), Math.cos(yaw) * dist);
		this.camera.lookAt(this.focus);
	}

	/** Frame what has grown so far, so the picture stays full from sapling to crown. */
	private aimShot(shot: Shot, week: number, yaw: number): void {
		const aspect = this.w / this.h;
		const tan = Math.tan((FOV * Math.PI) / 360);
		const n = Math.max(1, this.model.weeks.length);
		let dist: number;
		if (shot === 'grove') {
			const { spread, height } = this.model;
			dist = Math.max((spread * (aspect < 1 ? 0.72 : 0.98)) / (tan * aspect), (height * 0.62) / tan) + spread * 0.35;
			this.place(dist, Math.max(height * 0.4, dist * tan * 0.3), height * 0.4 + dist * 0.2, yaw);
		} else if (shot === 'low') {
			dist = Math.max(17, 7 / (tan * aspect));
			this.place(dist, 7.6, 1.1, yaw);
		} else {
			const top = weekHeight(week, this.model.step) + 2;
			const half = 4.2 + (this.model.spread - 3.6) * (1 - Math.exp((-week / n) * 7));
			dist = Math.max((top * 0.55) / tan, half / (tan * aspect));
			const lookY = Math.max(top * 0.5, dist * tan * 0.8);
			this.place(dist, lookY, lookY + dist * 0.05, yaw);
		}
		this.u.uHaze.value = Math.max(24, dist * 0.8);
		this.camera.clearViewOffset();
		this.camera.updateProjectionMatrix();
	}

	private aim(f: Frame): void {
		const { state } = f;
		if (f.shot) return this.aimShot(f.shot, state.week, 0.7 + state.yaw + f.turn);
		const aspect = this.w / this.h;
		const tan = Math.tan((FOV * Math.PI) / 360);
		const top = this.model.height + 2.2;
		// Far enough to hold the whole crown in the space beside (or above) the text.
		const usable = aspect < 1 ? 0.86 : 0.6;
		const wideDist = Math.max((top * 0.6) / tan, 9.8 / (tan * aspect * usable));
		const y = weekHeight(Math.max(0, state.week - 0.8), this.model.step);
		const closeDist = (aspect < 1 ? 21 : 15.5) + (state.week / Math.max(1, this.model.weeks.length)) * 6;
		const dist = closeDist + (wideDist - closeDist) * state.wide;
		const lookY = (y * 0.86 + 0.4) * (1 - state.wide) + top * 0.53 * state.wide;
		const yaw = 0.7 + state.yaw + f.turn;
		const rise = 0.13 * (1 - state.wide) + 0.035 * state.wide;
		const eyeY = Math.max(1.2, lookY + dist * rise);
		// Felled: come down and look at the rings, far enough back to hold the whole face.
		const near = f.timber?.look ?? 0;
		const back = Math.max(1, 0.86 / aspect);
		const lerp = (a: number, b: number): number => a + (b - a) * near;
		this.place(lerp(dist, 2 * back), lerp(lookY, CUT_Y - 0.12), lerp(eyeY, CUT_Y + 3 * back), yaw);
		this.camera.setViewOffset(this.w, this.h, (0.5 - f.anchorX) * this.w, f.liftY * this.h, this.w, this.h);
	}

	/** Points the fall away from the viewer and a little to the right. */
	aimFall(): void {
		const away = new Vector3(-this.camera.position.x, 0, -this.camera.position.z).normalize();
		this.u.uFall.value.set(away.x * 0.75 - away.z * 0.66, away.z * 0.75 + away.x * 0.66).normalize();
	}

	/** Canvas pixels → index of the ring under them, or -1. */
	ringUnder(x: number, y: number): number {
		const face = this.u.uFace.value;
		const to = new Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(this.camera).sub(this.camera.position);
		if (to.y >= 0) return -1;
		const hit = this.camera.position.clone().addScaledVector(to, (face.y - this.camera.position.y) / to.y);
		return ringAt(ringWidths(this.model), Math.hypot(hit.x - face.x, hit.z - face.z) / face.w, Math.atan2(hit.z - face.z, hit.x - face.x));
	}

	render(f: Frame): void {
		const cut = f.timber?.cut ?? false;
		this.u.uCut.value = cut ? 1 : 0;
		this.u.uFell.value = f.timber?.fell ?? 0;
		this.u.uRing.value = f.timber?.ring ?? -1;
		this.faces.forEach((m) => { m.visible = cut; });
		this.u.uFlock.value = f.flock;
		if (this.birds) this.birds.visible = f.flock >= 0;
		this.u.uGold.value = f.gold;
		this.u.uTime.value = f.time;
		this.u.uWeek.value = f.state.week;
		this.u.uGust.value = f.gust;
		this.u.uRegrow.value = f.regrow;
		this.u.uBare.value = f.bare;
		this.u.uHot.value = f.hot;
		this.paintSeason(f.state.week, f.dt, f.weather);
		this.aim(f);
		this.renderer.render(this.scene, this.camera);
	}

	/** World point → canvas pixels, plus pixels per world unit there. */
	project(p: Vec3): { x: number; y: number; scale: number } {
		const v = new Vector3(...p);
		const depth = v.distanceTo(this.camera.position);
		v.project(this.camera);
		return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, scale: this.h / (2 * Math.tan((FOV * Math.PI) / 360) * depth) };
	}

	dispose(): void {
		this.renderer.dispose();
	}
}
