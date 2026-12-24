// sprig.ts — small build-time SVG twigs in the tree's vocabulary:
//   repoSprig  one repo's whole run, a leaf per active week (projects list)
//   weekBranch one week's repos, a cluster per repo (updates page)
// Wood and labels use CSS tokens so both follow the theme.
import { rng, type TreeData } from './model';
import { leafColor, mix } from './season';

const f = (n: number): string => n.toFixed(1);
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function leaf(x: number, y: number, angle: number, size: number, fill: string): string {
	const [c, s] = [Math.cos(angle) * size, Math.sin(angle) * size];
	const mid = (k: number): string => `${f(x + c * 0.45 - s * 0.42 * k)} ${f(y + s * 0.45 + c * 0.42 * k)}`;
	return `<path fill="${fill}" d="M${f(x)} ${f(y)}Q${mid(1)} ${f(x + c)} ${f(y + s)}Q${mid(-1)} ${f(x)} ${f(y)}"/>`;
}

/** Many of the year's leaf colours vanish on a pale page without an edge. */
const edged = (leaves: string): string => `<g stroke="var(--fy-wood)" stroke-width="0.9">${leaves}</g>`;

export function repoSprig(data: TreeData, repo: string): string | null {
	const row = data.repos.find((r) => r.repo === repo);
	const active = row?.rows.filter(([, lines]) => lines > 0) ?? [];
	if (!row || active.length === 0) return null;
	const n = data.weeks.length;
	const [w, h, mid] = [260, 56, 30];
	const max = Math.max(...data.repos.flatMap((r) => r.rows.map(([, l]) => l)));
	const x = (week: number): number => 8 + (week / Math.max(1, n - 1)) * (w - 30);
	const y = (week: number): number => mid + Math.sin(week * 0.55 + repo.length) * 2.5;
	const [from, to] = [active[0][0], active[active.length - 1][0]];
	const stem = Array.from({ length: (to - from) * 2 + 1 }, (_, i) => `${f(x(from + i / 2))} ${f(y(from + i / 2))}`);
	const leaves = active.map(([week, lines], i) => {
		const size = 6 + 20 * Math.sqrt(lines / max);
		return leaf(x(week), y(week), (i % 2 ? 1 : -1) * (0.75 + size / 60) , size, leafColor(data.weeks[week].start));
	});
	const label = `${active.length} active ${active.length === 1 ? 'week' : 'weeks'} of ${n} on record`;
	const line = stem.length > 1 ? `<path d="M${stem.join('L')}" fill="none" stroke="var(--fy-wood)" stroke-width="1.6" stroke-linecap="round"/>` : '';
	return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><path d="M4 ${mid}H${w - 4}" stroke="var(--ds-line)" stroke-width="1"/>${line}${edged(leaves.join(''))}</svg>`;
}

export interface BranchRepo { repo: string; lines: number; prs: number; titles: string[] | null }

const LINES_PER_SPRIG_LEAF = 1000;

/** One leaf per 1,000 lines; berries are merged pull requests. */
export function weekBranch(repos: BranchRepo[], weekStart: string, label: string): string {
	const rows = [...repos].sort((a, b) => b.lines - a.lines);
	const color = leafColor(weekStart);
	const shades = [color, mix(color, '#FFFFFF', 0.18), mix(color, '#3E4C86', 0.28)];
	const cell = 142;
	const w = Math.max(3, rows.length) * cell + 60;
	const [h, base] = [236, 170];
	const parts = rows.map((r, i) => {
		const rand = rng(`${r.repo}:${weekStart}`);
		const x0 = 44 + i * cell;
		const count = r.lines > 0 ? Math.ceil(r.lines / LINES_PER_SPRIG_LEAF) : 0;
		const radius = 10 + 4.6 * Math.sqrt(count);
		const cx = x0 + 34;
		const cy = base - 34 - Math.min(56, radius * 0.8);
		const ry = Math.min(radius, 62);
		const rx = Math.min(radius, 54);
		const leaves = Array.from({ length: count }, () => {
			const a = rand() * Math.PI * 2;
			const d = Math.sqrt(rand());
			return leaf(cx + Math.cos(a) * d * rx * 0.8, cy + Math.sin(a) * d * ry * 0.72, a + (rand() - 0.5) * 1.6, 13 + rand() * 7, shades[Math.floor(rand() * 3)]);
		}).join('');
		const berries = Array.from({ length: r.prs }, () => {
			const a = rand() * Math.PI * 2;
			const d = 0.55 + rand() * 0.5;
			return `<circle cx="${f(cx + Math.cos(a) * d * rx)}" cy="${f(cy + Math.sin(a) * d * ry * 0.9)}" r="3.4" fill="var(--fy-berry)"/>`;
		}).join('');
		const merged = r.prs ? `, ${r.prs} merged` : '';
		const title = `${r.repo}: ${r.lines.toLocaleString('en-US')} lines${merged}${r.titles?.length ? `\n${r.titles.slice(0, 2).join('\n')}` : ''}`;
		const text = r.repo.length > 18 ? `${r.repo.slice(0, 17)}…` : r.repo;
		return `<g><title>${esc(title)}</title><path d="M${x0} ${base}Q${x0 + 20} ${base - 8} ${f(cx)} ${f(cy)}" fill="none" stroke="var(--fy-wood)" stroke-width="3" stroke-linecap="round"/>${edged(leaves)}${berries}<text x="${x0 - 4}" y="${base + 30}">${esc(text)}</text><text x="${x0 - 4}" y="${base + 47}" class="n">${r.lines.toLocaleString('en-US')}</text></g>`;
	});
	const stem = `<path d="M0 ${base + 5}Q${w / 2} ${base - 6} ${w - 20} ${base - 1}L${w - 20} ${base + 1}Q${w / 2} ${base + 2} 0 ${base + 13}Z" fill="var(--fy-wood)"/>`;
	return `<svg class="fy-branch" viewBox="0 0 ${w} ${h}" style="min-width:${Math.round(w * 0.62)}px;max-width:${w}px" role="img" aria-label="${esc(`${label}: ${rows.map((r) => `${r.repo} ${r.lines} lines`).join(', ')}`)}">${stem}${parts.join('')}</svg>`;
}
