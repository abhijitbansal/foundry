// felling.ts — the saw line on the home page's trunk, and the panel that reads
// the rings. The timing is in timber.ts; the drawing is in scene.ts.
import { closeDrawings, rustle, saw, stampThud } from '../eggs';
import { found, onWord } from '../secrets';
import type { ClimbState } from './climb';
import { nf, type Turn } from './kit';
import { trunkAt, weekNote, type TreeModel } from './model';
import type { TreeScene } from './scene';
import { createTimber, CUT_Y, type TimberFrame } from './timber';
import { trunkRadius } from './wood';

interface Setup {
	root: HTMLElement;
	stage: HTMLElement;
	scene: TreeScene;
	model: TreeModel;
	labels: { week: string; dates: string }[];
	nameOf: (repo: string) => string;
	turn: Turn;
	toTop: () => void;
}

export interface Felling {
	readonly standing: boolean;
	step(dt: number, climb: ClimbState, screens: number, bare: number): TimberFrame & { ring: number };
	/** Keep the saw line on the trunk. Call after the frame is drawn. */
	place(): void;
}

export function wireFelling({ root, stage, scene, model, labels, nameOf, turn, toTop }: Setup): Felling {
	const n = model.weeks.length;
	const line = root.querySelector<HTMLButtonElement>('[data-saw]');
	const panel = root.querySelector<HTMLElement>('[data-stump]');
	const range = root.querySelector<HTMLInputElement>('[data-ring]');
	const plant = root.querySelector<HTMLButtonElement>('[data-plant]');
	if (!line || !panel || !range || !plant) throw new Error('tree: the stump panel is incomplete');
	const [week, text] = ['[data-s-week]', '[data-s-text]'].map((q) => panel.querySelector(q)!);

	let ring = -1;
	let ready = false; // the whole tree is up and its trunk is in view
	let wantedUntil = 0; // asked for from further down the page; lapses, so it never falls unasked
	let thud: ReturnType<typeof setTimeout> | undefined;
	let read0 = ''; // where the pointer last chose a ring, so a resting mouse leaves the slider alone
	let cutAt = 0;
	let screensNow = 0;
	let byKeyboard = false;

	const timber = createTimber(n, (phase) => {
		root.toggleAttribute('data-felled', phase === 'falling' || phase === 'down');
		if (phase === 'sawing') saw();
		if (phase === 'falling') {
			rustle();
			thud = setTimeout(stampThud, 1350);
		}
		if (phase === 'standing') clearTimeout(thud);
		// Hiding a focused control would drop focus to the top of the page.
		if (panel.contains(document.activeElement) || (phase === 'sawing' && document.activeElement === line)) stage.focus({ preventScroll: true });
		panel.hidden = phase !== 'down';
		if (phase === 'down') {
			found('timber');
			if (byKeyboard) range.focus({ preventScroll: true });
		}
		if (phase === 'growing' || phase === 'standing') ring = -1;
	});

	function read(i: number): void {
		if (i === ring || !model.weeks[i]) return;
		ring = i;
		const w = model.weeks[i];
		week!.textContent = labels[i].week;
		text!.textContent = `${labels[i].dates}. ${nf.format(w.lines)} lines. ${weekNote(w, nameOf)}`;
		range!.value = String(i + 1);
		range!.setAttribute('aria-valuetext', `${labels[i].week}, ${labels[i].dates}, ${nf.format(w.lines)} lines`);
	}
	const cut = (): void => {
		if (timber.phase !== 'standing') return;
		scene.aimFall();
		cutAt = screensNow;
		timber.cut();
	};

	line.addEventListener('click', (e) => { byKeyboard = e.detail === 0; cut(); });
	plant.addEventListener('click', () => timber.plant());
	range.addEventListener('input', () => read(Number(range.value) - 1));
	stage.addEventListener('click', (e) => {
		if (timber.phase !== 'down' || (e.target as Element).closest('button, input, [data-stump]')) return;
		const box = stage.getBoundingClientRect();
		read(scene.ringUnder(e.clientX - box.left, e.clientY - box.top));
	});
	onWord((word) => {
		if (word === 'escape') {
			wantedUntil = 0;
			timber.plant();
		}
		if (word !== 'timber' || timber.phase !== 'standing') return;
		byKeyboard = true;
		wantedUntil = performance.now() + 2500;
		closeDrawings();
		if (!ready) toTop();
	});

	return {
		get standing() { return timber.phase === 'standing'; },
		step(dt, climb, screens, bare) {
			screensNow = screens;
			ready = climb.wide > 0.97 && climb.week > n - 0.05 && bare < 0.1;
			if (ready && performance.now() < wantedUntil) {
				wantedUntil = 0;
				cut();
			}
			if (timber.phase !== 'standing' && Math.abs(screens - cutAt) > 0.3) timber.stand();
			const frame = timber.step(dt);
			if (timber.phase === 'down') {
				if (ring < 0) read(n - 1);
				const at = turn.pointer ? `${turn.pointer.x},${turn.pointer.y}` : '';
				if (turn.pointer && !turn.dragging && at !== read0) read(scene.ringUnder(turn.pointer.x, turn.pointer.y));
				read0 = at;
			}
			return { ...frame, ring: timber.phase === 'down' ? ring : -1 };
		},
		place() {
			const show = ready && timber.phase === 'standing';
			line.toggleAttribute('data-on', show);
			if (!show) return;
			const p = scene.project(trunkAt(CUT_Y));
			line.style.width = `${Math.max(44, trunkRadius(CUT_Y, model.height + 0.5) * 2 * p.scale + 26)}px`;
			line.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
			if (byKeyboard && document.activeElement === stage) line.focus({ preventScroll: true });
		},
	};
}
