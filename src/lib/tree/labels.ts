// labels.ts — keeps name labels from covering each other. Pure: given where
// each label would like to sit, says where it goes, or null to hide it.

export interface LabelWish { x: number; y: number; w: number }
export interface LabelBounds { width: number; top: number; bottom: number; max?: number }

const ROW = 28;

/** Earlier wishes win, so pass the most important first. */
export function settleLabels(wishes: (LabelWish | null)[], b: LabelBounds): ({ x: number; y: number } | null)[] {
	const taken: LabelWish[] = [];
	const hits = (x: number, y: number, w: number): boolean => taken.some((t) => Math.abs(t.x - x) < (t.w + w) / 2 + 6 && Math.abs(t.y - y) < ROW);
	return wishes.map((wish) => {
		if (!wish || taken.length >= (b.max ?? Infinity)) return null;
		const x = Math.min(b.width - wish.w / 2 - 12, Math.max(wish.w / 2 + 12, wish.x));
		let y = wish.y;
		for (let i = 0; i < 14 && hits(x, y, wish.w); i++) y += (i % 2 ? 1 : -1) * ROW * (i + 1);
		if (hits(x, y, wish.w) || y < b.top || y > b.bottom) return null;
		taken.push({ x, y, w: wish.w });
		return { x, y };
	});
}
