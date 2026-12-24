// mount.ts — wires the home page's climb: scroll, labels, caption, rail.
// Gestures, hover and stage upkeep are shared with the framed trees (kit.ts).
import { isDrawingsOpen } from '../eggs';
import { wireFelling } from './felling';
import { climbAt, ease, screenOfWeek, trackScreens, type ClimbState } from './climb';
import { createHover, createTurn, nf, wireStage } from './kit';
import { settleLabels } from './labels';
import { createLoop } from './loop';
import { buildTree, weekNote, type TreeData } from './model';
import { TreeScene } from './scene';

const STACKED = '(max-width: 899px), (max-aspect-ratio: 1/1)'; // same query as TreeHero.astro

function need<T extends Element>(root: Element, selector: string): T {
	const el = root.querySelector<T>(selector);
	if (!el) throw new Error(`tree: missing ${selector}`);
	return el;
}

export function mountTree(root: HTMLElement, data: TreeData, names: Record<string, string>): void {
	const stage = need<HTMLElement>(root, '[data-stage]');
	const canvas = need<HTMLCanvasElement>(root, 'canvas');
	const model = buildTree(data);
	const scene = new TreeScene(canvas, model);
	const n = model.weeks.length;
	const nameOf = (repo: string): string => names[repo] ?? repo;
	const stacked = matchMedia(STACKED);
	// One "screen" of the climb, measured from the section itself: a phone's
	// address bar changes innerHeight mid-scroll, but not this.
	const unit = (): number => root.offsetHeight / trackScreens(n);
	const scrolled = (): number => Math.max(0, (window.scrollY - root.offsetTop) / unit());

	/* ---- labels: one per limb, named at the tip ---- */
	const holder = need<HTMLElement>(root, '[data-labels]');
	const labels = model.limbs.map((limb) => {
		const a = document.createElement('a');
		a.className = 'fy-tree__label';
		a.textContent = nameOf(limb.repo);
		a.tabIndex = -1; // the projects list below is the keyboard route
		if (names[limb.repo]) a.href = `#p-${limb.repo}`;
		holder.append(a);
		return { limb, a, width: a.offsetWidth };
	}).sort((a, b) => b.limb.lines - a.limb.lines);

	function placeLabels(state: ClimbState, bare: number): void {
		const week = Math.ceil(state.week) - 1;
		const canopy = state.phase === 'canopy';
		const wishes = labels.map(({ limb, width }) => {
			const recent = model.weeks[week]?.lead === limb.repo || (week >= limb.first && week - limb.first < 2);
			const climbing = state.phase === 'climb' && state.week > limb.first + 0.2 && recent && state.wide < 0.2 && bare < 0.5;
			if (!felling.standing || (!canopy && !climbing)) return null;
			const at = canopy ? limb.tip : (model.clusters.find((c) => c.repo === limb.repo && c.week === week)?.pos ?? limb.tip);
			const p = scene.project([at[0], at[1] + 0.5, at[2]]);
			return { x: p.x, y: p.y, w: width };
		});
		const spots = settleLabels(wishes, { width: stage.clientWidth, top: 96, bottom: stage.clientHeight - 30, max: stacked.matches ? 9 : undefined });
		labels.forEach(({ a }, i) => {
			const spot = spots[i];
			if (spot) a.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -100%)`;
			a.toggleAttribute('data-on', Boolean(spot));
		});
	}

	/* ---- caption and rail ---- */
	const caption = need<HTMLElement>(root, '[data-caption]');
	const [cWeek, cDates, cLines, cNote] = ['week', 'dates', 'lines', 'note'].map((k) => need<HTMLElement>(caption, `[data-c-${k}]`));
	const ticks = [...need(root, '[data-rail]').querySelectorAll<HTMLAnchorElement>('a[data-week]')];
	ticks.forEach((t) =>
		t.addEventListener('click', (e) => {
			if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.detail === 0) return; // new tab, or keyboard: follow the link
			e.preventDefault();
			window.scrollTo({ top: root.offsetTop + screenOfWeek(Number(t.dataset.week)) * unit(), behavior: 'smooth' });
		}),
	);

	let shownWeek = -1;
	function showWeek(state: ClimbState): void {
		if (root.dataset.phase !== state.phase) root.dataset.phase = state.phase;
		const i = Math.min(n - 1, Math.max(0, Math.ceil(state.week) - 1));
		if (i === shownWeek) return;
		shownWeek = i;
		const w = model.weeks[i];
		cWeek.textContent = ticks[i]?.dataset.label ?? w.id;
		cDates.textContent = ticks[i]?.dataset.dates ?? '';
		cLines.textContent = `${nf.format(w.lines)} lines`;
		const fresh = i > 0 && w.fresh.length ? `New limb: ${w.fresh.map(nameOf).join(', ')}. ` : '';
		cNote.textContent = fresh + weekNote(w, nameOf);
		ticks.forEach((t, k) => t.toggleAttribute('data-now', k === i));
	}

	/* ---- frame ---- */
	const turn = createTurn(stage);
	const felling = wireFelling({ root, stage, scene, model, labels: ticks.map((t) => ({ week: t.dataset.label ?? '', dates: t.dataset.dates ?? '' })), nameOf, turn, toTop: () => window.scrollTo({ top: root.offsetTop, behavior: 'instant' }) });
	const hover = createHover(scene, model, need(root, '[data-tip]'), stage, nameOf, (i) => ticks[i]?.dataset.label ?? '');
	let screens = scrolled();
	let bare = isDrawingsOpen() ? 1 : 0;
	let hot = -1;

	const loop = createLoop((time, dt) => {
		screens += (scrolled() - screens) * (1 - Math.exp(-dt * 7));
		bare += ((isDrawingsOpen() ? 1 : 0) - bare) * (1 - Math.exp(-dt * 6));
		turn.coast(dt);
		const climb = climbAt(screens, n);
		const f = felling.step(dt, climb, scrolled(), bare);
		const state = f.week === null ? climb : { ...climb, week: f.week };
		const narrow = stacked.matches;
		const anchorX = narrow ? 0.48 : 0.74 - 0.24 * ease(state.phase === 'canopy' || screens > 2 ? state.wide : 0);
		const liftY = narrow ? (screens < 2 ? (stage.clientWidth / stage.clientHeight > 0.6 ? 0.14 : 0.235) * (0.3 + 0.7 * state.wide) : 0.08 * (1 - state.wide)) : 0;
		scene.render({ state, time, dt, turn: turn.turn, anchorX: anchorX + (0.5 - anchorX) * f.look, liftY: liftY + (0.1 - liftY) * f.look, hot, bare, timber: f, ...turn.effects(time, dt) });
		stage.style.setProperty('--sky', scene.sky);
		showWeek(climb);
		placeLabels(state, bare);
		felling.place();
		hot = hover(turn, felling.standing ? state.week : 0); // nothing to name on a felled tree
	});

	wireStage(scene, root, stage, canvas, loop, () => {
		// The GPU is not coming back: fall back to one screen with the drawing.
		const inside = window.scrollY < root.offsetTop + root.offsetHeight;
		document.documentElement.removeAttribute('data-climb');
		if (inside) window.scrollTo({ top: 0, behavior: 'instant' });
	});
}
