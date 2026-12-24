// loop.ts — one animation loop per tree. Browsers hold a pending frame while
// a tab is hidden, so stopping must cancel it: otherwise every tab switch
// would leave one more loop running.

export interface Loop {
	/** Run while `visible` and the page is showing; stop otherwise. */
	setVisible(visible: boolean): void;
	setHidden(hidden: boolean): void;
	/** A lost GPU context blocks the loop until it is given back. */
	setBlocked(blocked: boolean): void;
	readonly running: boolean;
}

export function createLoop(
	frame: (seconds: number, dt: number) => void,
	raf: (cb: (ms: number) => void) => number = (cb) => requestAnimationFrame(cb),
	cancel: (id: number) => void = (id) => cancelAnimationFrame(id),
): Loop {
	let visible = false;
	let hidden = false;
	let blocked = false;
	let id: number | null = null;
	let last: number | null = null;

	const tick = (ms: number): void => {
		id = raf(tick);
		const t = ms / 1000;
		const dt = last === null ? 0.016 : Math.min(0.1, Math.max(0, t - last));
		last = t;
		try {
			frame(t, dt);
		} catch (err) {
			blocked = true; // one report, not sixty a second
			update();
			throw err;
		}
	};
	const update = (): void => {
		const should = visible && !hidden && !blocked;
		if (should && id === null) {
			last = null;
			id = raf(tick);
		} else if (!should && id !== null) {
			cancel(id);
			id = null;
		}
	};
	return {
		setVisible(v) { visible = v; update(); },
		setHidden(h) { hidden = h; update(); },
		setBlocked(b) { blocked = b; update(); },
		get running() { return id !== null; },
	};
}
