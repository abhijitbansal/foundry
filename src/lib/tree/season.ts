// season.ts — leaf and sky colour as a function of the date. The year is a
// loop of hand-picked stops, so weeks not yet recorded (blossom in April)
// already have a colour. Pure: used by the poster and sprigs at build time
// and by the 3D scene in the browser.

export type RGB = [number, number, number];

interface Stop {
	day: number; // day of year, 0-365
	leaf: string;
	day_sky: string;
	night_sky: string;
}

const STOPS: Stop[] = [
	{ day: 0, leaf: '#E9F2F8', day_sky: '#B4C8D8', night_sky: '#131A2E' },
	{ day: 60, leaf: '#CFE0D8', day_sky: '#BCD0DA', night_sky: '#131C30' },
	{ day: 95, leaf: '#F0A3B6', day_sky: '#CFDDE6', night_sky: '#1A1C36' },
	{ day: 125, leaf: '#A9CC4A', day_sky: '#BFE0E6', night_sky: '#14223A' },
	{ day: 180, leaf: '#6DB544', day_sky: '#A9DCE6', night_sky: '#10253C' },
	{ day: 215, leaf: '#2F9455', day_sky: '#A6DAE0', night_sky: '#0F2638' },
	{ day: 250, leaf: '#4C8F3C', day_sky: '#BFDFD8', night_sky: '#142535' },
	{ day: 270, leaf: '#C9A92B', day_sky: '#E2DDBF', night_sky: '#222338' },
	{ day: 290, leaf: '#F0AE22', day_sky: '#F0D9AE', night_sky: '#2A2138' },
	{ day: 308, leaf: '#EC7420', day_sky: '#F0C9A6', night_sky: '#2D1E38' },
	{ day: 325, leaf: '#C9343A', day_sky: '#E3C0B8', night_sky: '#281C38' },
	{ day: 338, leaf: '#8E3A5C', day_sky: '#CDC1CC', night_sky: '#1E1B36' },
	{ day: 350, leaf: '#C3DDEC', day_sky: '#B9C9D8', night_sky: '#161B32' },
	{ day: 366, leaf: '#E9F2F8', day_sky: '#B4C8D8', night_sky: '#131A2E' },
];

export function hexToRgb(hex: string): RGB {
	return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
}

export function rgbToHex(c: RGB): string {
	return `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function mix(a: string, b: string, t: number): string {
	const [x, y] = [hexToRgb(a), hexToRgb(b)];
	return rgbToHex(x.map((v, i) => v + (y[i] - v) * t) as RGB);
}

export function dayOfYear(iso: string): number {
	const [y, m, d] = iso.split('-').map(Number);
	return (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000;
}

function at(day: number, key: 'leaf' | 'day_sky' | 'night_sky'): string {
	const i = Math.max(1, STOPS.findIndex((s) => s.day >= day));
	const [a, b] = [STOPS[i - 1], STOPS[i]];
	return mix(a[key], b[key], (day - a.day) / (b.day - a.day));
}

export const leafColor = (iso: string): string => at(dayOfYear(iso), 'leaf');
export const skyColor = (iso: string, theme: 'light' | 'dark'): string => at(dayOfYear(iso), theme === 'dark' ? 'night_sky' : 'day_sky');

/** WCAG relative luminance. */
export function luminance(hex: string): number {
	const [r, g, b] = hexToRgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** A leaf colour light enough to carry ink text, whatever the season. */
export const chipColor = (iso: string): string => mix(leafColor(iso), '#FFFFFF', 0.4);
