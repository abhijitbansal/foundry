// climb.ts — scroll position → what the tree and camera should be doing.
// Pure, so the choreography is testable without a browser.

export interface ClimbState {
	/** Weeks grown so far, 0…n. */
	week: number;
	/** 0 = close on the climb, 1 = stood back to see the whole tree. */
	wide: number;
	phase: 'arrival' | 'climb' | 'canopy';
	/** Turns of the camera round the trunk, in radians. */
	yaw: number;
}

const REWIND = 1; // screens of scroll that un-grow the tree
const PER_WEEK = 0.17;
const CANOPY = 1.5;
const HOLD = 0.35; // the arrival view holds this long before rewinding

export const trackScreens = (weeks: number): number => REWIND + weeks * PER_WEEK + CANOPY + 1;

/** Screens scrolled at which week `w` (0-based) is fully grown. */
export const screenOfWeek = (w: number): number => REWIND + (w + 1) * PER_WEEK;
export const screenOfCanopy = (weeks: number): number => REWIND + weeks * PER_WEEK + 0.8;

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
export const ease = (t: number): number => {
	const x = clamp(t);
	return x * x * (3 - 2 * x);
};

export function climbAt(screens: number, weeks: number): ClimbState {
	const top = REWIND + weeks * PER_WEEK;
	const s = Math.max(0, screens);
	if (s < REWIND) {
		const t = ease((s - HOLD) / (REWIND - HOLD));
		return { week: weeks * (1 - t), wide: 1 - t, phase: s < REWIND * 0.7 ? 'arrival' : 'climb', yaw: t * 0.6 };
	}
	if (s < top) {
		const t = (s - REWIND) / (top - REWIND);
		return { week: t * weeks, wide: 0, phase: 'climb', yaw: 0.6 + t * Math.PI * 1.7 };
	}
	const t = ease((s - top) / 0.8);
	return { week: weeks, wide: t, phase: t > 0.5 ? 'canopy' : 'climb', yaw: 0.6 + Math.PI * 1.7 + t * 0.5 };
}
