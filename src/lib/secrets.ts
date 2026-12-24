// secrets.ts — what is hidden on the site, the words that can be typed, and
// which finds this tab has made. Nothing leaves the browser: finds live in
// sessionStorage and are gone when the tab closes.
import { readFlag, writeFlag } from './eggs';

export type SecretId = 'timber' | 'flock' | 'seasons' | 'gust' | 'plans' | 'anvil' | 'machine';

/** The word only machines are shown (src/pages/llms.txt.ts). */
export const MACHINE_WORD = 'heartwood';

export const SECRETS: { id: SecretId; hint: string; found: string; keys?: boolean }[] = [
	{ id: 'timber', hint: 'The tree on the home page has a dashed line near the ground. It means what you think it means.', found: 'Timber. One ring for every week.' },
	{ id: 'flock', hint: 'Something lives in the crown. Drag any tree through one full turn and it leaves.', found: 'The birds have gone. They come back.' },
	{ id: 'gust', hint: 'Press and hold a tree until the wind gets up.', found: 'A gust. The leaves grow back on their own.' },
	{ id: 'seasons', hint: 'The sky takes orders. On a page with a tree, type the name of a season.', found: 'Weather on request. Escape hands the sky back.', keys: true },
	{ id: 'plans', hint: 'Type “plans” to see what holds the leaves up.', found: 'The bare tree. Type it again for leaves.', keys: true },
	{ id: 'anvil', hint: 'The small bar beside my name, just below, is an anvil. Strike it three times.', found: 'Struck and stamped.' },
	{ id: 'machine', hint: 'One word is written where machines look first. Ask an AI to read abhijitbansal.com/llms.txt, then type the word on a page with a tree.', found: 'All gold. You needed a machine for that one.', keys: true },
];

const SEASONS: Record<string, string> = { spring: '2026-04-10', summer: '2026-07-12', autumn: '2026-10-22', fall: '2026-10-22', winter: '2026-01-06' };
const WORDS = ['plans', 'timber', MACHINE_WORD, ...Object.keys(SEASONS)];
const LONGEST = Math.max(...WORDS.map((w) => w.length));

/** The word a run of typing ends in, if it is one of ours. */
export const wordIn = (typed: string): string | null => WORDS.find((w) => typed.endsWith(w)) ?? null;
export const seasonDate = (word: string): string | null => SEASONS[word] ?? null;

/* ---- finds ---- */
const finds = new Set<(id: SecretId) => void>();
const key = (id: SecretId): string => `fy-found-${id}`;
const here = new Set<SecretId>(); // for browsers that refuse storage
export const isFound = (id: SecretId): boolean => here.has(id) || readFlag(key(id));
export const onFound = (fn: (id: SecretId) => void): void => { finds.add(fn); };
export function found(id: SecretId): void {
	if (isFound(id)) return;
	here.add(id);
	writeFlag(key(id), true);
	finds.forEach((fn) => fn(id));
}

/* ---- typing ---- */
const listeners = new Set<(word: string) => void>();
/** Called with each word as it is typed, or 'escape'. */
export const onWord = (fn: (word: string) => void): void => { listeners.add(fn); };

export function listenForWords(): void {
	let typed = '';
	let last = 0;
	window.addEventListener('keydown', (e) => {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const at = e.target as HTMLElement | null;
		// A slider takes no letters, so typing with one focused still counts.
		if (at?.isContentEditable || at?.tagName === 'TEXTAREA' || (at instanceof HTMLInputElement && at.type !== 'range')) return;
		if (e.key === 'Escape') listeners.forEach((fn) => fn('escape'));
		if (e.key.length !== 1) return;
		if (e.timeStamp - last > 2200) typed = '';
		last = e.timeStamp;
		typed = (typed + e.key.toLowerCase()).slice(-LONGEST);
		const word = wordIn(typed);
		if (!word) return;
		typed = '';
		listeners.forEach((fn) => fn(word));
	});
}

/** Weather and gold leaf, for whichever trees are on the page. */
export function createMood(): { weather: string | null; gold: number; step(dt: number): void } {
	let gilded = false;
	const mood = {
		weather: null as string | null,
		gold: 0,
		step(dt: number): void { mood.gold += ((gilded ? 1 : 0) - mood.gold) * (1 - Math.exp(-dt * 2.2)); },
	};
	onWord((word) => {
		if (word === 'escape') {
			mood.weather = null;
			gilded = false;
		} else if (word === MACHINE_WORD) {
			gilded = !gilded;
			found('machine');
		} else if (seasonDate(word)) {
			mood.weather = seasonDate(word);
			found('seasons');
		}
	});
	return mood;
}
