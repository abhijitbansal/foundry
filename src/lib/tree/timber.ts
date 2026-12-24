// timber.ts — the felling of the home page's tree, as time → numbers. Saw,
// fall, look down at the stump, then grow back. No DOM and no three.js.
import { ease } from './climb';
import { lapse } from './growth';

export const CUT_Y = 1.63; // height of the saw cut
const SAW_S = 0.9;
const FALL_S = 1.7;
const LOOK_AFTER_S = 1.2; // into the fall
const LOOK_S = 1.5;
const GROW_S = 4;

export type TimberPhase = 'standing' | 'sawing' | 'falling' | 'down' | 'growing';

export interface TimberFrame {
	cut: boolean;
	/** 0 upright … 1 on the ground. */
	fell: number;
	/** 0 the usual view … 1 looking down at the stump. */
	look: number;
	/** Weeks to show while it grows back, or null to follow the scroll. */
	week: number | null;
}

export interface Timber {
	readonly phase: TimberPhase;
	cut(): void;
	plant(): void;
	/** Back upright at once, for someone who scrolls away. */
	stand(): void;
	step(dt: number): TimberFrame;
}

/** Slow to start, fast to land, one small bounce. */
export function fallAt(t: number): number {
	const x = Math.min(1, Math.max(0, t / FALL_S));
	if (x < 0.82) return (x / 0.82) ** 2.6;
	const b = (x - 0.82) / 0.18;
	return 1 - 0.045 * Math.sin(b * Math.PI);
}

export function createTimber(weeks: number, onPhase: (p: TimberPhase) => void = () => {}): Timber {
	let phase: TimberPhase = 'standing';
	let t = 0;
	const go = (p: TimberPhase): void => {
		phase = p;
		t = 0;
		onPhase(p);
	};
	return {
		get phase() { return phase; },
		cut() { if (phase === 'standing') go('sawing'); },
		plant() { if (phase === 'down') go('growing'); },
		stand() { if (phase !== 'standing') go('standing'); },
		step(dt) {
			t += dt;
			if (phase === 'sawing' && t >= SAW_S) go('falling');
			else if (phase === 'falling' && t >= LOOK_AFTER_S + LOOK_S) go('down');
			else if (phase === 'growing' && t >= GROW_S) go('standing');
			switch (phase) {
				case 'standing': return { cut: false, fell: 0, look: 0, week: null };
				case 'sawing': return { cut: true, fell: 0, look: 0, week: null };
				case 'falling': return { cut: true, fell: fallAt(t), look: ease((t - LOOK_AFTER_S) / LOOK_S), week: null };
				case 'down': return { cut: true, fell: 1, look: 1, week: null };
				case 'growing': return { cut: false, fell: 0, look: 1 - ease(t / 1.6), week: lapse(t, weeks, GROW_S) };
			}
		},
	};
}
