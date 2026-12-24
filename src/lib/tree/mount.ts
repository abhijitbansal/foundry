// mount.ts — wires the scene to the page: scroll, drag, hover, labels,
// theme, and the two easter eggs that live in the tree.
import { onDrawingsChange, isDrawingsOpen, rustle } from '../eggs';
import { readTheme } from '../theme';
import { climbAt, ease, screenOfWeek, type ClimbState } from './climb';
import { buildTree, type TreeData } from './model';
import { TreeScene } from './scene';

const HOLD_MS = 900;
const GUST_S = 2.6;
const BARE_S = 1.6;
const REGROW_S = 1.8;
const nf = new Intl.NumberFormat('en-US');

interface Els {
	root: HTMLElement;
	stage: HTMLElement;
	canvas: HTMLCanvasElement;
	labels: HTMLElement;
	tip: HTMLElement;
	caption: HTMLElement;
	rail: HTMLElement;
}

function find(root: HTMLElement): Els {
	const q = <T extends HTMLElement>(s: string): T => {
		const el = root.querySelector<T>(s);
		if (!el) throw new Error(`tree: missing ${s}`);
		return el;
	};
	return { root, stage: q('[data-stage]'), canvas: q('canvas'), labels: q('[data-labels]'), tip: q('[data-tip]'), caption: q('[data-caption]'), rail: q('[data-rail]') };
}

export function mountTree(root: HTMLElement, data: TreeData, names: Record<string, string>): void {
	const el = find(root);
	const model = buildTree(data);
	const scene = new TreeScene(el.canvas, model);
	const n = model.weeks.length;
	const nameOf = (repo: string): string => names[repo] ?? repo;

	let screens = window.scrollY / window.innerHeight;
	let turn = 0;
	let spin = 0;
	let hot = -1;
	let bare = isDrawingsOpen() ? 1 : 0;
	let gustAt = -Infinity;
	let shownWeek = -1;
	let shownPhase = '';
	let visible = true;
	let running = false;
	let last = 0;
	let pointer: { x: number; y: number } | null = null;

	/* ---- labels: one per limb, named at the tip ---- */
	const labels = model.limbs.map((limb) => {
		const a = document.createElement('a');
		a.className = 'fy-tree__label';
		a.textContent = nameOf(limb.repo);
		a.tabIndex = -1; // the projects list below is the keyboard route
		if (names[limb.repo]) a.href = `#p-${limb.repo}`;
		el.labels.append(a);
		return { limb, a, width: a.offsetWidth };
	});

	function placeLabels(state: ClimbState, narrow: boolean): void {
		const week = Math.ceil(state.week) - 1;
		const taken: { x: number; y: number; w: number }[] = [];
		const wanted = labels
			.map((l) => {
				const born = state.week > l.limb.first + 0.2;
				const recent = model.weeks[week]?.lead === l.limb.repo || (week >= l.limb.first && week - l.limb.first < 2);
				const show = state.phase === 'canopy' ? true : state.phase === 'climb' && born && recent && state.wide < 0.2;
				return { ...l, show };
			})
			.sort((a, b) => b.limb.lines - a.limb.lines);
		for (const l of wanted) {
			let on = l.show && bareTree() < 0.5 || (l.show && state.phase === 'canopy');
			if (on) {
				const at = state.phase === 'canopy' ? l.limb.tip : (model.clusters.find((c) => c.repo === l.limb.repo && c.week === week)?.pos ?? l.limb.tip);
				const p = scene.project([at[0], at[1] + 0.5, at[2]]);
				const x = Math.min(window.innerWidth - l.width / 2 - 12, Math.max(l.width / 2 + 12, p.x));
				let y = p.y;
				for (let i = 0; i < 14 && taken.some((t) => Math.abs(t.x - x) < (t.w + l.width) / 2 + 6 && Math.abs(t.y - y) < 28); i++) y += i % 2 ? 28 * (i + 1) : -28 * (i + 1);
				const clash = taken.some((t) => Math.abs(t.x - x) < (t.w + l.width) / 2 + 6 && Math.abs(t.y - y) < 28);
				if (clash || y < 96 || y > window.innerHeight - 30 || (narrow && taken.length >= 9)) on = false;
				else {
					taken.push({ x, y, w: l.width });
					l.a.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
				}
			}
			l.a.toggleAttribute('data-on', on);
		}
	}

	/* ---- caption and rail ---- */
	const cap = {
		week: el.caption.querySelector('[data-c-week]')!,
		dates: el.caption.querySelector('[data-c-dates]')!,
		lines: el.caption.querySelector('[data-c-lines]')!,
		note: el.caption.querySelector('[data-c-note]')!,
	};
	const ticks = [...el.rail.querySelectorAll<HTMLAnchorElement>('a[data-week]')];
	ticks.forEach((t) =>
		t.addEventListener('click', (e) => {
			e.preventDefault();
			window.scrollTo({ top: el.root.offsetTop + screenOfWeek(Number(t.dataset.week)) * window.innerHeight, behavior: 'smooth' });
		}),
	);

	function caption(state: ClimbState): void {
		if (state.phase !== shownPhase) {
			shownPhase = state.phase;
			el.root.dataset.phase = state.phase;
		}
		const i = Math.min(n - 1, Math.max(0, Math.ceil(state.week) - 1));
		if (i === shownWeek) return;
		shownWeek = i;
		const w = model.weeks[i];
		const tick = ticks[i];
		cap.week.textContent = tick?.dataset.label ?? w.id;
		cap.dates.textContent = tick?.dataset.dates ?? '';
		cap.lines.textContent = `${nf.format(w.lines)} lines`;
		const fresh = w.fresh.map(nameOf);
		const lead = w.lead ? `Mostly ${nameOf(w.lead)}.` : 'A quiet week.';
		cap.note.textContent = i > 0 && fresh.length ? `New limb: ${fresh.join(', ')}. ${lead}` : lead;
		ticks.forEach((t, k) => t.toggleAttribute('data-now', k === i));
	}

	/* ---- hover: nearest cluster under the pointer ---- */
	function hover(state: ClimbState): void {
		let best = -1;
		let bestZ = 0;
		if (pointer && !dragging) {
			model.clusters.forEach((c, i) => {
				if (c.leaves === 0 || c.week > state.week - 0.4) return;
				const p = scene.project(c.pos);
				if (Math.hypot(p.x - pointer!.x, p.y - pointer!.y) < c.radius * 0.95 * p.scale + 4 && p.scale > bestZ) {
					best = i;
					bestZ = p.scale;
				}
			});
		}
		if (best !== hot) {
			hot = best;
			const c = model.clusters[hot];
			el.tip.toggleAttribute('data-on', Boolean(c));
			if (c) {
				const merged = c.merges ? ` · ${c.merges} merged` : '';
				el.tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: nameOf(c.repo) }), `${ticks[c.week]?.dataset.label ?? ''} · ${nf.format(c.lines)} lines${merged}`);
			}
		}
		if (hot >= 0 && pointer) {
			const x = Math.min(pointer.x + 16, window.innerWidth - el.tip.offsetWidth - 12);
			el.tip.style.transform = `translate(${x}px, ${pointer.y + 18}px)`;
		}
	}

	/* ---- drag to turn, hold for a gust ---- */
	let dragging = false;
	let down: { x: number; y: number; t: number; id: number } | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	const endPress = (): void => {
		clearTimeout(holdTimer);
		down = null;
		dragging = false;
		el.stage.removeAttribute('data-dragging');
	};
	el.stage.addEventListener('pointerdown', (e) => {
		if (e.button !== 0 || (e.target as Element).closest('a, button')) return;
		down = { x: e.clientX, y: e.clientY, t: turn, id: e.pointerId };
		clearTimeout(holdTimer);
		holdTimer = setTimeout(() => {
			if (!down || dragging) return;
			gustAt = performance.now() / 1000;
			rustle();
		}, HOLD_MS);
	});
	window.addEventListener('pointermove', (e) => {
		if (e.pointerType === 'mouse') pointer = (e.target as Element | null)?.closest?.('[data-stage]') ? { x: e.clientX, y: e.clientY - el.stage.getBoundingClientRect().top } : null;
		if (!down || e.pointerId !== down.id) return;
		const dx = e.clientX - down.x;
		if (!dragging && Math.hypot(dx, e.clientY - down.y) > 8) {
			dragging = true;
			clearTimeout(holdTimer);
			el.stage.setAttribute('data-dragging', '');
		}
		if (dragging) {
			const next = down.t - dx * 0.007;
			spin = next - turn;
			turn = next;
		}
	});
	window.addEventListener('pointerup', endPress);
	window.addEventListener('pointercancel', endPress);
	window.addEventListener('blur', endPress);

	/* ---- frame loop ---- */
	const bareTree = (): number => bare;

	function gustState(t: number): { gust: number; regrow: number } {
		const g = t - gustAt;
		if (g < GUST_S) return { gust: g / GUST_S, regrow: 1 };
		if (g < GUST_S + BARE_S) return { gust: 1, regrow: 1 };
		if (g < GUST_S + BARE_S + REGROW_S) return { gust: 0, regrow: (g - GUST_S - BARE_S) / REGROW_S };
		return { gust: 0, regrow: 1 };
	}

	function frame(now: number): void {
		if (!running) return;
		requestAnimationFrame(frame);
		const t = now / 1000;
		const dt = Math.min(0.1, t - last || 0.016);
		last = t;
		const target = Math.max(0, (window.scrollY - el.root.offsetTop) / window.innerHeight);
		screens += (target - screens) * (1 - Math.exp(-dt * 7));
		if (!dragging) {
			spin *= Math.exp(-dt * 3);
			turn += spin;
		}
		bare += ((isDrawingsOpen() ? 1 : 0) - bare) * (1 - Math.exp(-dt * 6));

		const state = climbAt(screens, n);
		const narrow = window.innerWidth < 900;
		const beside = narrow ? 0.48 : 0.74 - 0.24 * ease(state.phase === 'canopy' || screens > 2 ? state.wide : 0);
		const lift = narrow ? (screens < 2 ? 0.235 * (0.3 + 0.7 * state.wide) : 0.08 * (1 - state.wide)) : 0;
		scene.render({ state, time: t, turn, anchorX: beside, liftY: lift, hot, bare, ...gustState(t) });
		el.stage.style.setProperty('--sky', scene.sky);
		caption(state);
		placeLabels(state, narrow);
		hover(state);
	}

	function run(): void {
		const should = visible && !document.hidden;
		if (should && !running) {
			running = true;
			last = 0;
			requestAnimationFrame(frame);
		} else if (!should) running = false;
	}

	const size = (): void => {
		const r = el.stage.getBoundingClientRect();
		scene.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, window.innerWidth < 900 ? 1.5 : 1.75));
	};
	const theme = (): void => scene.setTheme(readTheme(), getComputedStyle(document.body).getPropertyValue('--ds-bg').trim());

	size();
	theme();
	new ResizeObserver(size).observe(el.stage);
	new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(el.stage);
	document.addEventListener('visibilitychange', run);
	onDrawingsChange(() => run());
	el.canvas.addEventListener('webglcontextlost', () => { running = false; el.root.removeAttribute('data-live'); });
	run();
	requestAnimationFrame(() => el.root.setAttribute('data-live', ''));
}
