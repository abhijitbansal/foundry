// kit.ts — what every live tree shares, on the home climb and in the framed
// stages alike: turning, the held gust, the hover tip, theme, size and GPU loss.
import { rustle } from '../eggs';
import { createMood, found } from '../secrets';
import { readTheme } from '../theme';
import type { Loop } from './loop';
import type { TreeModel } from './model';
import type { TreeScene } from './scene';

const HOLD_MS = 900;
const GUST_S = 2.6;
const BARE_S = 1.6;
const REGROW_S = 1.8;
const FLOCK_S = 6.5;
export const nf = new Intl.NumberFormat('en-US');

export interface Turn {
	turn: number;
	dragging: boolean;
	/** Pointer over the stage, in stage pixels. */
	pointer: { x: number; y: number } | null;
	coast(dt: number): void;
	/** Everything the visitor has set off, `t` seconds in: spread into the frame. */
	effects(t: number, dt: number): { gust: number; regrow: number; flock: number; weather: string | null; gold: number };
}

/** How far through a gust, then bare, then growing back. */
function gustAtTime(g: number): { gust: number; regrow: number } {
	if (g < GUST_S) return { gust: g / GUST_S, regrow: 1 };
	if (g < GUST_S + BARE_S) return { gust: 1, regrow: 1 };
	if (g < GUST_S + BARE_S + REGROW_S) return { gust: 0, regrow: (g - GUST_S - BARE_S) / REGROW_S };
	return { gust: 0, regrow: 1 };
}

/** Drag to turn, a full turn for the birds, press and hold for a gust. */
export function createTurn(stage: HTMLElement): Turn {
	let spin = 0;
	let gustAt = -Infinity;
	let flockAt = -Infinity;
	let circled = 0; // radians dragged since the birds last left
	const mood = createMood();
	let down: { x: number; y: number; turn: number; id: number } | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const self: Turn = {
		turn: 0,
		dragging: false,
		pointer: null,
		coast(dt) {
			if (self.dragging) return;
			spin *= Math.exp(-dt * 3);
			self.turn += spin * dt * 60;
		},
		effects(t, dt) {
			mood.step(dt);
			const away = t - flockAt;
			return { ...gustAtTime(t - gustAt), flock: away < FLOCK_S ? away : -1, weather: mood.weather, gold: mood.gold };
		},
	};
	const end = (): void => {
		clearTimeout(timer);
		down = null;
		self.dragging = false;
		stage.removeAttribute('data-dragging');
	};
	const release = (e: PointerEvent): void => { if (e.pointerId === down?.id) end(); };
	stage.addEventListener('pointerdown', (e) => {
		if (down || e.button !== 0 || (e.target as Element).closest('a, button, input, [data-text]')) return;
		down = { x: e.clientX, y: e.clientY, turn: self.turn, id: e.pointerId };
		timer = setTimeout(() => {
			if (!down || self.dragging) return;
			gustAt = performance.now() / 1000;
			rustle();
			found('gust');
		}, HOLD_MS);
	});
	window.addEventListener('pointermove', (e) => {
		if (e.pointerType === 'mouse') {
			const on = e.target instanceof Element && stage.contains(e.target) && !e.target.closest('a, button, input, [data-text]');
			const r = on ? stage.getBoundingClientRect() : null;
			self.pointer = r ? { x: e.clientX - r.left, y: e.clientY - r.top } : null;
		}
		if (!down || e.pointerId !== down.id) return;
		const dx = e.clientX - down.x;
		if (!self.dragging && Math.hypot(dx, e.clientY - down.y) > 8) {
			self.dragging = true;
			clearTimeout(timer);
			stage.setAttribute('data-dragging', '');
		}
		if (self.dragging) {
			const next = down.turn - dx * 0.007;
			spin = next - self.turn;
			self.turn = next;
			circled += spin;
			if (Math.abs(circled) >= Math.PI * 2) {
				circled = 0;
				flockAt = performance.now() / 1000;
				rustle();
				found('flock');
			}
		}
	});
	document.addEventListener('mouseleave', () => { self.pointer = null; });
	window.addEventListener('pointerup', release);
	window.addEventListener('pointercancel', release);
	window.addEventListener('blur', end);
	return self;
}

/** Names the clump of leaves under the pointer. Returns its index, or -1. */
export function createHover(scene: TreeScene, model: TreeModel, tip: HTMLElement, stage: HTMLElement, nameOf: (repo: string) => string, weekLabel: (i: number) => string) {
	let hot = -1;
	return (turn: Turn, week: number): number => {
		const at = turn.dragging ? null : turn.pointer;
		let best = -1;
		let near = 0;
		if (at) model.clusters.forEach((c, i) => {
			if (c.leaves === 0 || c.week > week - 0.4) return;
			const p = scene.project(c.pos);
			if (p.scale > near && Math.hypot(p.x - at.x, p.y - at.y) < c.radius * 0.95 * p.scale + 4) {
				best = i;
				near = p.scale;
			}
		});
		if (best !== hot) {
			hot = best;
			const c = model.clusters[hot];
			tip.toggleAttribute('data-on', Boolean(c));
			if (c) {
				const merged = c.merges ? ` · ${c.merges} merged` : '';
				tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: nameOf(c.repo) }), `${weekLabel(c.week)} · ${nf.format(c.lines)} lines${merged}`);
			}
		}
		if (hot >= 0 && at) {
			const x = Math.max(8, Math.min(at.x + 16, stage.clientWidth - tip.offsetWidth - 12));
			const y = Math.min(at.y + 18, stage.clientHeight - tip.offsetHeight - 8);
			tip.style.transform = `translate(${x}px, ${y}px)`;
		}
		return hot;
	};
}

/** Size, theme, visibility and GPU loss. `onGone` runs if the GPU never comes back. */
export function wireStage(scene: TreeScene, root: HTMLElement, stage: HTMLElement, canvas: HTMLCanvasElement, loop: Loop, onGone?: () => void): void {
	const size = (): void => {
		if (stage.clientWidth && stage.clientHeight) scene.resize(stage.clientWidth, stage.clientHeight, Math.min(window.devicePixelRatio || 1, window.innerWidth < 900 ? 1.5 : 1.75));
	};
	const theme = (): void => scene.setTheme(readTheme(), getComputedStyle(document.body).getPropertyValue('--ds-bg').trim());
	size();
	theme();
	new ResizeObserver(size).observe(stage);
	new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	new IntersectionObserver((es) => loop.setVisible(es[es.length - 1].isIntersecting)).observe(stage);

	// Phones take the GPU back from hidden tabs, so only visible seconds count
	// against it; once the drawing has taken over, a late return is ignored.
	let gone: ReturnType<typeof setTimeout> | undefined;
	let lost = false;
	let over = false;
	const wait = (): void => {
		clearTimeout(gone);
		if (lost && !over && !document.hidden) gone = setTimeout(() => { over = true; onGone?.(); }, 4000);
	};
	document.addEventListener('visibilitychange', () => { loop.setHidden(document.hidden); wait(); });
	canvas.addEventListener('webglcontextlost', (e) => {
		e.preventDefault(); // asks the browser to give it back
		loop.setBlocked(true);
		root.removeAttribute('data-live');
		lost = true;
		wait();
	});
	canvas.addEventListener('webglcontextrestored', () => {
		if (over) return;
		lost = false;
		wait();
		loop.setBlocked(false);
		root.setAttribute('data-live', '');
	});
	loop.setHidden(document.hidden);
	requestAnimationFrame(() => root.setAttribute('data-live', ''));
}
