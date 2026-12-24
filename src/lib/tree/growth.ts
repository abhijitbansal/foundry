// growth.ts — how many weeks a framed tree is showing, and why. Four things
// want a say (the opening time-lapse, the slider, the play button and the
// article being read), so the rules live here, free of the DOM.
const GROW_S = 6;

/** Weeks grown after `t` seconds of the time-lapse: slows into the finish. */
export function lapse(t: number, weeks: number, seconds = GROW_S): number {
	const x = Math.min(1, Math.max(0, t / seconds));
	return weeks * (1 - (1 - x) ** 1.7);
}

/** Index of the article under the reading line, or null above the first. */
export function readingIndex(tops: number[], line: number): number | null {
	let found: number | null = null;
	tops.forEach((top, i) => { if (top <= line) found = i; });
	return found;
}

export interface Growth {
	/** Weeks grown right now, as a fraction. */
	readonly week: number;
	readonly playing: boolean;
	/** Where the slider belongs. Never the lagging week, or it would fight the hand moving it. */
	readonly slider: number;
	toggle(): void;
	choose(weeks: number): void;
	/** The reader reached the article that shows `weeks` grown. Repeats are ignored. */
	read(weeks: number): void;
	step(dt: number): void;
}

export function createGrowth(end: number): Growth {
	let week = 0;
	let goal = end;
	let at: number | null = 0; // seconds into the time-lapse, or null once settled
	let reading: number | null = null;
	return {
		get week() { return week; },
		get playing() { return at !== null; },
		get slider() { return Math.max(1, at === null ? goal : Math.ceil(week - 0.05)); },
		toggle() {
			if (at === null) at = 0;
			else {
				goal = Math.max(1, Math.ceil(week));
				at = null;
			}
		},
		choose(weeks) {
			at = null;
			goal = weeks;
		},
		read(weeks) {
			if (weeks === reading) return;
			const opening = reading === null && weeks === end; // at the top already: let it grow
			reading = weeks;
			if (opening) return;
			at = null;
			goal = weeks;
		},
		step(dt) {
			if (at === null) {
				week += (goal - week) * (1 - Math.exp(-dt * 5));
				return;
			}
			at += dt;
			week = lapse(at, end);
			if (week >= end) {
				at = null;
				goal = reading ?? end;
			}
		},
	};
}
