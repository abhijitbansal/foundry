// eggs.ts — shared runtime for the three hidden easter eggs (touchmark,
// bare tree, gust). Synth functions are ported verbatim
// from design_handoff_eggs/src/Foundry 4A - Easter Eggs.dc.html — the
// frequencies/gains/envelopes are tuned, don't touch them. Everything here
// is client-only (imported from inline <script> modules); there is no
// server/build-time usage.

type DrawingsListener = (open: boolean) => void;

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
	if (typeof window === 'undefined') return null;
	const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AC) return null;
	if (!ctx) ctx = new AC();
	if (ctx.state === 'suspended') ctx.resume();
	return ctx;
}

let noiseBuffer: AudioBuffer | null = null;
let noiseBufferCtx: AudioContext | null = null;

function noise(c: AudioContext): AudioBuffer {
	if (!noiseBuffer || noiseBufferCtx !== c) {
		const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.3), c.sampleRate);
		const data = buf.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		noiseBuffer = buf;
		noiseBufferCtx = c;
	}
	return noiseBuffer;
}

/** Egg 1 — one hammer-blow ring, step 0/1/2 rising in pitch. */
export function tink(step: number): void {
	const c = audio();
	if (!c) return;
	const t = c.currentTime + 0.01;
	const base = [1568, 1760, 1976][Math.min(step, 2)];
	([
		[base, 0.09],
		[base * 1.503, 0.045],
		[base * 2.39, 0.025],
	] as const).forEach(([f, v], i) => {
		const o = c.createOscillator();
		const g = c.createGain();
		o.type = 'sine';
		o.frequency.value = f;
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(v, t + 0.006);
		g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26 + i * 0.06);
		o.connect(g);
		g.connect(c.destination);
		o.start(t);
		o.stop(t + 0.5);
	});
	const ns = c.createBufferSource();
	ns.buffer = noise(c);
	const hp = c.createBiquadFilter();
	hp.type = 'highpass';
	hp.frequency.value = 4000;
	const ng = c.createGain();
	ng.gain.setValueAtTime(0.04, t);
	ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
	ns.connect(hp);
	hp.connect(ng);
	ng.connect(c.destination);
	ns.start(t);
	ns.stop(t + 0.05);
}

/** Egg 1 — the third-strike stamp thud. */
export function stampThud(): void {
	const c = audio();
	if (!c) return;
	const t = c.currentTime + 0.01;
	const o = c.createOscillator();
	const g = c.createGain();
	o.type = 'sine';
	o.frequency.setValueAtTime(120, t);
	o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(0.28, t + 0.012);
	g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
	o.connect(g);
	g.connect(c.destination);
	o.start(t);
	o.stop(t + 0.4);
	const ns = c.createBufferSource();
	ns.buffer = noise(c);
	const f = c.createBiquadFilter();
	f.type = 'lowpass';
	f.frequency.value = 260;
	const ng = c.createGain();
	ng.gain.setValueAtTime(0.16, t);
	ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
	ns.connect(f);
	f.connect(ng);
	ng.connect(c.destination);
	ns.start(t);
	ns.stop(t + 0.15);
}

/** Egg 2 — pencil-slide open/close toggle. */
export function shhk(open: boolean): void {
	const c = audio();
	if (!c) return;
	const t = c.currentTime + 0.01;
	const ns = c.createBufferSource();
	ns.buffer = noise(c);
	const f = c.createBiquadFilter();
	f.type = 'bandpass';
	f.Q.value = 0.9;
	f.frequency.setValueAtTime(open ? 900 : 2200, t);
	f.frequency.exponentialRampToValueAtTime(open ? 2600 : 700, t + 0.22);
	const g = c.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(0.055, t + 0.03);
	g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
	ns.connect(f);
	f.connect(g);
	g.connect(c.destination);
	ns.start(t);
	ns.stop(t + 0.3);
}

/** Egg 3 — a gust through the leaves: noise swept up, then away. */
export function rustle(): void {
	const c = audio();
	if (!c) return;
	const t = c.currentTime + 0.01;
	const ns = c.createBufferSource();
	ns.buffer = noise(c);
	ns.loop = true;
	const f = c.createBiquadFilter();
	f.type = 'bandpass';
	f.Q.value = 0.6;
	f.frequency.setValueAtTime(700, t);
	f.frequency.exponentialRampToValueAtTime(3200, t + 0.9);
	f.frequency.exponentialRampToValueAtTime(500, t + 2.6);
	const g = c.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(0.09, t + 0.7);
	g.gain.exponentialRampToValueAtTime(0.0001, t + 2.7);
	ns.connect(f);
	f.connect(g);
	g.connect(c.destination);
	ns.start(t);
	ns.stop(t + 2.8);
}

/** Computed once at module load — matches the reference's mount-time read. */
export const reducedMotion: boolean =
	typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let hintPrinted = false;

/** The riddle — printed once per page load regardless of how many eggs call it. */
export function printConsoleHint(): void {
	if (hintPrinted || typeof window === 'undefined') return;
	hintPrinted = true;
	// eslint-disable-next-line no-console
	console.log(
		'%c⚒ THE FOUNDRY %c— three things are hidden here.%c\n\n   I.   the smith strikes thrice, at the foot of the page\n   II.  ask the tree for its P·L·A·N·S\n   III. press and hold the tree until the wind gets up\n',
		'font-family:monospace;font-weight:700;color:#A62C1C',
		'font-family:monospace;color:#73879A',
		'font-family:monospace;color:#6DB544',
	);
}

export function readFlag(key: string): boolean {
	if (typeof window === 'undefined') return false;
	try {
		return window.sessionStorage.getItem(key) === '1';
	} catch {
		return false;
	}
}

export function writeFlag(key: string, value: boolean): void {
	if (typeof window === 'undefined') return;
	try {
		window.sessionStorage.setItem(key, value ? '1' : '0');
	} catch {
		// Private-mode sessionStorage can throw on write — the egg still
		// works for the tab's lifetime, it just won't survive a reload.
	}
}

/** Site-wide `plans` key buffer + Esc — 5-key window, 2.2s timeout, ignores
 * inputs/contenteditable/modified keys, matching the reference's _onKey. */
export function wireGlobalHotkeys(onPlans: () => void, onEscape: () => void): () => void {
	let buf = '';
	let lastKey = 0;
	const handler = (e: KeyboardEvent) => {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		const target = e.target as HTMLElement | null;
		const tag = target?.tagName ?? '';
		if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
		if (e.key === 'Escape') {
			onEscape();
			return;
		}
		if (typeof e.key === 'string' && e.key.length === 1) {
			const now = Date.now();
			if (now - lastKey > 2200) buf = '';
			lastKey = now;
			buf = (buf + e.key.toLowerCase()).slice(-5);
			if (buf === 'plans') {
				buf = '';
				onPlans();
			}
		}
	};
	window.addEventListener('keydown', handler);
	return () => window.removeEventListener('keydown', handler);
}

/** Egg 2 shared state — BaseLayout's keydown buffer flips it, the tree
 * (lib/tree/mount.ts) drops its leaves to show the bare structure. Modules
 * are singletons per page load, so every importer sees the same state. */
let drawingsOpen = false;
const drawingsListeners = new Set<DrawingsListener>();

export function isDrawingsOpen(): boolean {
	return drawingsOpen;
}

export function onDrawingsChange(fn: DrawingsListener): () => void {
	drawingsListeners.add(fn);
	return () => drawingsListeners.delete(fn);
}

export function toggleDrawings(): void {
	drawingsOpen = !drawingsOpen;
	shhk(drawingsOpen);
	writeFlag('fy-drawings', drawingsOpen);
	drawingsListeners.forEach((fn) => fn(drawingsOpen));
}

export function closeDrawings(): void {
	if (drawingsOpen) toggleDrawings();
}

/** Instant restore on load — no sound, no animation, it's a resume not a trigger. */
export function restoreDrawings(): void {
	drawingsOpen = readFlag('fy-drawings');
	drawingsListeners.forEach((fn) => fn(drawingsOpen));
}
