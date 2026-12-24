// stage.ts — a framed live tree on an inner page (TreeStage.astro). It grows
// by itself once, then follows its slider, or the week being read.
import { isDrawingsOpen } from '../eggs';
import { createHover, createTurn, nf, wireStage } from './kit';
import { settleLabels } from './labels';
import { createLoop } from './loop';
import { buildGrove, buildTree, weekNote, type TreeData } from './model';
import { TreeScene, type Shot } from './scene';

const GROW_S = 6;

/** Index of the article under the reading line, or null above the first. */
export function readingIndex(tops: number[], line: number): number | null {
	let found: number | null = null;
	tops.forEach((top, i) => { if (top <= line) found = i; });
	return found;
}

/** Weeks grown after `t` seconds of the time-lapse: slows into the finish. */
export function lapse(t: number, weeks: number): number {
	const x = Math.min(1, Math.max(0, t / GROW_S));
	return weeks * (1 - (1 - x) ** 1.7);
}

export interface StagePayload { data: TreeData; names: Record<string, string>; labels: { week: string; dates: string }[] }

export function mountStage(root: HTMLElement, { data, names, labels: weekLabels }: StagePayload): void {
	const frame = root.querySelector<HTMLElement>('[data-stage]');
	const canvas = root.querySelector('canvas');
	const tip = root.querySelector<HTMLElement>('[data-tip]');
	if (!frame || !canvas || !tip) throw new Error('tree stage: markup is incomplete');
	const shot = (root.dataset.shot ?? 'whole') as Shot;
	const model = shot === 'grove' ? buildGrove(data) : buildTree(data);
	const scene = new TreeScene(canvas, model);
	const n = model.weeks.length;
	const end = Math.min(n, Number(root.dataset.until ?? n));
	const nameOf = (repo: string): string => names[repo] ?? repo;

	/* ---- where the growth should be ---- */
	let week = 0;
	let goal = end;
	let growing: number | null = 0; // seconds into the time-lapse, or null once settled
	const range = root.querySelector<HTMLInputElement>('[data-range]');
	const play = root.querySelector<HTMLButtonElement>('[data-play]');
	const setGrowing = (at: number | null): void => {
		growing = at;
		if (play) play.textContent = at === null ? 'Grow it again' : 'Pause';
	};
	range?.addEventListener('input', () => { setGrowing(null); goal = Number(range.value); });
	play?.addEventListener('click', () => {
		if (growing !== null) {
			goal = week;
			setGrowing(null);
		} else setGrowing(0);
	});

	const articles = root.dataset.follow ? [...document.querySelectorAll<HTMLElement>(root.dataset.follow)] : [];
	if (articles.length) {
		const read = (): void => {
			// Beside the list the line is mid-screen; stacked above it, just under the frame.
			const box = root.getBoundingClientRect();
			const beside = box.left > articles[0].getBoundingClientRect().left + 40;
			const line = beside ? window.innerHeight * 0.45 : box.bottom + 120;
			const i = readingIndex(articles.map((a) => a.getBoundingClientRect().top), line);
			const next = i === null ? n : Number(articles[i].dataset.week) + 1;
			if (next === goal && growing === null) return;
			if (i === null && growing !== null) return; // still at the top: let it finish growing
			setGrowing(null);
			goal = next;
		};
		window.addEventListener('scroll', read, { passive: true });
		read();
	}

	/* ---- names over the grove ---- */
	const holder = root.querySelector<HTMLElement>('[data-labels]');
	const tags = shot !== 'grove' || !holder ? [] : model.limbs.map((limb) => {
		const el = document.createElement('span');
		el.className = 'fy-tree__label';
		el.textContent = nameOf(limb.repo);
		holder.append(el);
		return { limb, el, width: el.offsetWidth, crown: Math.max(...model.clusters.filter((c) => c.repo === limb.repo).map((c) => c.pos[1] + c.radius * 0.7)) };
	}).sort((a, b) => b.limb.lines - a.limb.lines);

	function placeTags(): void {
		const wishes = tags.map(({ limb, width, crown }) => {
			if (week < limb.first + 0.6) return null;
			const life = Math.min(1, (week - limb.first) / Math.max(1, limb.last - limb.first + 1));
			const p = scene.project([limb.tip[0], crown * (0.35 + 0.65 * life) + 0.4, limb.tip[2]]);
			return { x: p.x, y: p.y, w: width };
		});
		settleLabels(wishes, { width: frame!.clientWidth, top: 34, bottom: frame!.clientHeight - 24, max: frame!.clientWidth < 600 ? 7 : undefined }).forEach((spot, i) => {
			const { el } = tags[i];
			if (spot) el.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -100%)`;
			el.toggleAttribute('data-on', Boolean(spot));
		});
	}

	/* ---- caption ---- */
	const parts = ['week', 'dates', 'lines', 'note'].map((k) => root.querySelector<HTMLElement>(`[data-c-${k}]`));
	let shown = -1;
	function caption(): void {
		const i = Math.min(n - 1, Math.max(0, Math.ceil(week - 0.05) - 1));
		if (i === shown) return;
		shown = i;
		const w = model.weeks[i];
		const text = [weekLabels[i].week, weekLabels[i].dates, `${nf.format(w.lines)} lines`, weekNote(w, nameOf)];
		parts.forEach((p, k) => { if (p) p.textContent = text[k]; });
		if (range) {
			range.value = String(i + 1);
			range.setAttribute('aria-valuetext', `${text[0]}, ${text[1]}, ${text[2]}`);
		}
	}

	const turn = createTurn(frame);
	const hover = createHover(scene, model, tip, frame, nameOf, (i) => weekLabels[i].week);
	const alwaysBare = root.hasAttribute('data-bare');
	let bare = alwaysBare ? 1 : 0;
	let hot = -1;
	const loop = createLoop((time, dt) => {
		if (growing !== null) {
			growing += dt;
			week = lapse(growing, end);
			goal = end;
			if (week >= end) setGrowing(null);
		} else week += (goal - week) * (1 - Math.exp(-dt * 5));
		bare += ((alwaysBare || isDrawingsOpen() ? 1 : 0) - bare) * (1 - Math.exp(-dt * 6));
		turn.coast(dt);
		// Growth also carries the camera round, so scrubbing time turns the tree.
		scene.render({ state: { week, wide: 1, phase: 'canopy', yaw: (week / Math.max(1, n)) * 1.5 }, shot, time, dt, turn: turn.turn, anchorX: 0.5, liftY: 0, hot, bare, ...turn.gust(time) });
		frame.style.setProperty('--sky', scene.sky);
		caption();
		placeTags();
		hot = alwaysBare ? -1 : hover(turn, week);
	});
	wireStage(scene, root, frame, canvas, loop, () => document.documentElement.removeAttribute('data-stages'));
}
