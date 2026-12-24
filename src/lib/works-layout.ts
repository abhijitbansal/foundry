// works-layout.ts — hand-tuned layout tables, copied verbatim from
// design_handoff_works/works-city.jsx (YARD, YARD_PLATES). Keyed by repo
// name; a new repo needs a slot added here or assertYardCoverage in works.ts
// throws. Do not hand-tune the handoff coordinates — regenerate from the
// design source if the yard plan itself changes. Later additions are NOT in
// that source and must survive any regeneration: raja, swatkats, plate 04
// and plate 02's moved label (2026-10-10); jarvis, job-finder and plate 05
// (2026-10-31); portable-artifacts and beast_explainer (2026-11-20);
// smokejumper, pandorras_box, steadyhand, ghostlap, pdm-loop and plate 06
// (2026-12-09).
//
// The weekly STRIP is different: which repos are active, and how many,
// changes every week, so its positions can't be a hand-tuned per-repo
// table like YARD — layoutStripGrid() below places whatever repos that
// week has into a wrapping multi-row grid. STRIP_ARCHETYPES keeps each
// repo's visual identity (footprint, archetype, chimneys) recognizable
// week to week; DEFAULT_STRIP_ARCHETYPE covers any repo without a
// hand-tuned entry so a new repo still renders instead of vanishing.

import type { PlateSpec, StripArchetype, StripLayoutEntry, YardLayoutEntry } from './works.types';

// Placement rules: read before adding or moving a slot, badge or label. No
// test catches a hidden badge or label; only a browser does.
//
// Nameplates: `np` is the badge's ground position, and the yard paints
// buildings back-to-front, so a badge parked where a later (nearer)
// building's roof lands is silently painted over. cubby, claude-skills and
// memekit all sat in exactly that spot — invisible for as long as the
// repos whose roofs cover them were missing from data/stats.json, visible
// again the moment the per-repo archive brought those buildings back. Each
// `np` below is verified clear by sampling the badge disc in a real
// browser; a point test at the centre alone passes over a 0.5px hairline
// that visibly strikes through the digits. Sample the whole disc again
// after moving one.
//
// What hides what: buildings paint in ascending x + y. A building hides any
// badge in its screen column (x - y) whose parent building paints earlier; a
// badge takes its parent's depth, not its own `np`'s. District labels paint
// under every building, so any building tall enough to reach one hides it,
// whatever its depth. The gantry crane and ingot stacks paint after the
// buildings, so they can cover a badge too.
//
// Place for growth: line counts only grow (the stats archive is a ratchet),
// and height is relative to the largest repo, so any building can reach 8
// storeys and can also shrink. Sample a new slot twice, with real data and with every repo
// forced to 8 storeys. The 8-storey pass must hide nothing that main does
// not already hide at 8 storeys.
//
// yardFootprints() (works.ts) and its unit test cover building and annex
// footprints only. They do not cover chimney `stacks` (which sit outside
// their parent's box), `np` positions, the crane/rail/flatcar furniture, or
// screen-space occlusion.
export const YARD: Record<string, YardLayoutEntry> = {
	cubby: { x: 0.9, y: 0.7, w: 2.9, d: 4.6, arch: 'hall', plate: 0, np: [6.7, 2.0], stacks: [[0.35, 1.7], [0.35, 3.2]], furnace: true, annex: true },
	'claude-skills': { x: 15.3, y: 1.0, w: 2.3, d: 1.9, arch: 'monitor', plate: 1, np: [17.8, 2.3], stacks: [[14.9, 1.35]] },
	floorprint: { x: 5.2, y: 4.9, w: 3.1, d: 1.7, arch: 'monitor', plate: 0, np: [8.8, 7.0], stacks: [] },
	sift: { x: 18.7, y: 1.1, w: 2.0, d: 1.5, arch: 'gableY', plate: 1, np: [21.2, 3.0], stacks: [] },
	cartoon: { x: 15.5, y: 3.9, w: 1.7, d: 1.3, arch: 'gableY', plate: 1, np: [17.6, 5.6], stacks: [[15.2, 4.15]] },
	'doc-scan': { x: 8.9, y: 5.0, w: 1.9, d: 1.4, arch: 'gableY', plate: 0, np: [11.2, 6.8], stacks: [] },
	foundry: { x: 5.9, y: 9.1, w: 2.0, d: 1.5, arch: 'gableX', plate: 2, np: [8.3, 11.0], stacks: [], flag: true },
	memekit: { x: 18.5, y: 3.8, w: 1.4, d: 1.1, arch: 'shed', plate: 1, np: [20.1, 4.1], stacks: [] },
	'design-system': { x: 9.0, y: 9.2, w: 1.5, d: 1.2, arch: 'shed', plate: 2, np: [10.9, 10.8], stacks: [] },
	folix: { x: 11.3, y: 4.9, w: 2.1, d: 1.6, arch: 'lot', plate: 0, np: [13.8, 6.9], stacks: [] },
	purix: { x: 11.5, y: 1.2, w: 2.1, d: 1.6, arch: 'monitor', plate: 0, np: [13.4, 3.0], stacks: [] },
	// Not from the design source: raja and swatkats (2026-10-10) sit on their
	// own north-east plate, 04, which was open sky in the handoff composition.
	// Placed by hand and badge-sampled in a real browser like every other np.
	raja: { x: 16.2, y: -6.9, w: 2.6, d: 1.9, arch: 'monitor', plate: 3, np: [19.3, -4.6], stacks: [[15.9, -6.4]], furnace: true },
	swatkats: { x: 14.9, y: -4.6, w: 1.4, d: 1.1, arch: 'shed', plate: 3, np: [16.6, -3.9], stacks: [] },
	// Not from the design source either: jarvis and job-finder (2026-10-31),
	// both coming soon, on plate 05 in the open north sky. Hand-placed and
	// badge-sampled in a real browser at 1440, 1100 and 768px. Plate 05 sits
	// low enough that job-finder at the 8-storey max still clears the top
	// edge (roof ≈ y 18).
	'job-finder': { x: 5.95, y: -8.15, w: 2.1, d: 1.6, arch: 'monitor', plate: 4, np: [8.35, -6.25], stacks: [] },
	jarvis: { x: 4.15, y: -6.25, w: 1.4, d: 1.2, arch: 'gableY', plate: 4, np: [5.85, -4.75], stacks: [] },
	// Not from the design source (2026-11-20): portable-artifacts sits on
	// plate 02, which grew 2.8 north because its south-east corner is outside
	// the fixed viewBox; beast_explainer (coming soon) joins plate 05,
	// which was widened east to make room. Hand-placed, badge-sampled in a
	// real browser.
	'portable-artifacts': { x: 16.4, y: -2.0, w: 1.7, d: 1.3, arch: 'monitor', plate: 1, np: [20.4, -2.0], stacks: [] },
	beast_explainer: { x: 8.7, y: -7.6, w: 1.5, d: 1.2, arch: 'shed', plate: 4, np: [10.4, -6.0], stacks: [] },
	// Not from the design source (2026-12-09): five private, coming-soon repos.
	// smokejumper sits on plate 02 in the gap between portable-artifacts and
	// claude-skills/sift. Its first spot, further east ([18.9, -1.0]), passed
	// the real-data check but hid swatkats' badge from 4 storeys up, so
	// smokejumper's x - y is kept off the columns of the badges behind it.
	// steadyhand sits on plate 05's open
	// south strip, in front of job-finder: the north-west corner is both
	// hidden by jarvis and too close to the top edge for 8 storeys.
	// pandorras_box, ghostlap and pdm-loop share the new plate 06 (below), in
	// the open sky between cubby's tower and plate 05. Badge-sampled in a real
	// browser at 1440/1100/768px with every repo forced to 8 storeys: the only
	// hidden badges are the three main already hides at that height (cubby,
	// purix, claude-skills). Labels 01, 04 and 05 are hidden at that height
	// too, as on main.
	smokejumper: { x: 17.8, y: -0.4, w: 1.6, d: 1.2, arch: 'monitor', plate: 1, np: [20.8, 0.2], stacks: [] },
	steadyhand: { x: 6.1, y: -6.3, w: 1.5, d: 1.1, arch: 'gableY', plate: 4, np: [6.85, -4.85], stacks: [] },
	pandorras_box: { x: 0.4, y: -4.4, w: 1.4, d: 1.2, arch: 'shed', plate: 5, np: [1.1, -2.8], stacks: [] },
	ghostlap: { x: 2.15, y: -4.3, w: 1.4, d: 1.1, arch: 'shed', plate: 5, np: [2.85, -2.85], stacks: [] },
	'pdm-loop': { x: 3.9, y: -4.3, w: 1.4, d: 1.1, arch: 'gableY', plate: 5, np: [4.6, -2.85], stacks: [] },
};

export const YARD_PLATES: PlateSpec[] = [
	{ x: 0, y: 0, w: 14, d: 7.2, label: '01 · APPS', lx: 0.1, ly: 7.5 },
	// 2026-11-20: grown north (y 0.4 -> -2.4, d 5.6 -> 8.4) for portable-artifacts.
	{ x: 14.7, y: -2.4, w: 8.1, d: 8.4, label: '02 · AGENT TOOLING', screen: [868, 495] },
	{ x: 5.4, y: 8.6, w: 6.0, d: 2.6, label: '03 · WEB & SITES', lx: 5.6, ly: 10.9, anchor: 'end' },
	// Plate 04 (hand-placed, 2026-10-10). Its label floats in the open sky
	// north-west of the plate: every spot along its edges collides with
	// claude-skills' chimney, sift's roof or the plate's own front edge.
	// 02's label moved down from [858, 415] because plate 04 now covers it.
	// 2026-10-31: 04's label moved from [640, 322] to above its own plate,
	// because swatkats at 6 storeys now covers the old spot and plate 05
	// sits just north of it.
	{ x: 14.5, y: -7.4, w: 5.0, d: 4.2, label: '04 · LOCAL AGENTS', screen: [812, 247] },
	// Plate 05 (hand-placed, 2026-10-31): open sky north of plate 04. Its
	// label names a status, not a category — rename it (or move the
	// buildings) when jarvis, job-finder, beast_explainer or steadyhand ships.
	// 2026-11-20: widened east (w 4.6 -> 6.8) for beast_explainer.
	{ x: 3.75, y: -8.45, w: 6.8, d: 3.4, label: '05 · COMING SOON', screen: [420, 290] },
	// Plate 06 (hand-placed, 2026-12-09): open sky north-west of plate 01,
	// between cubby's tower (screen x < 349) and plate 05. A building here can
	// reach 8 storeys without leaving the viewBox only while x + y stays above
	// -5.2 (flat roof) or -4.4 (gable). Its label floats in the open sky at
	// the top left: labels paint under buildings, and the first spot, just
	// above the plate ([385, 112]), was covered once pandorras_box reached 3
	// storeys. At [230, 40] the text ends about 9px short of pandorras_box's
	// screen columns and sits above cubby's 8-storey roof; sampled clear in a real browser at
	// 1440/1100/768px with every repo forced to 8 storeys.
	{ x: 0.1, y: -5.0, w: 5.4, d: 2.3, label: '06 · EXPERIMENTS', screen: [230, 40] },
];

export const STRIP_ARCHETYPES: Record<string, StripArchetype> = {
	cubby: { w: 3.3, d: 2.0, arch: 'hall', stacksRel: [[-0.35, 0.45], [-0.35, 1.3]], furnace: true },
	'claude-skills': { w: 1.9, d: 1.55, arch: 'monitor', stacksRel: [[-0.3, 0.25]] },
	sift: { w: 1.7, d: 1.4, arch: 'gableY', stacksRel: [], vent: true },
	'doc-scan': { w: 1.6, d: 1.3, arch: 'gableY', stacksRel: [], vent: true },
	floorprint: { w: 1.8, d: 1.35, arch: 'monitor', stacksRel: [], vent: true },
	cartoon: { w: 1.5, d: 1.2, arch: 'shed', stacksRel: [], vent: true },
	foundry: { w: 1.6, d: 1.3, arch: 'gableX', stacksRel: [], vent: true },
	memekit: { w: 1.4, d: 1.1, arch: 'shed', stacksRel: [] },
	'design-system': { w: 1.5, d: 1.2, arch: 'shed', stacksRel: [] },
	purix: { w: 1.7, d: 1.35, arch: 'monitor', stacksRel: [], vent: true },
	raja: { w: 1.9, d: 1.45, arch: 'monitor', stacksRel: [[-0.3, 0.35]], furnace: true },
	swatkats: { w: 1.4, d: 1.1, arch: 'shed', stacksRel: [] },
	'job-finder': { w: 1.9, d: 1.45, arch: 'monitor', stacksRel: [], vent: true },
	jarvis: { w: 1.5, d: 1.2, arch: 'gableY', stacksRel: [] },
	'portable-artifacts': { w: 1.7, d: 1.35, arch: 'monitor', stacksRel: [], vent: true },
	beast_explainer: { w: 1.5, d: 1.2, arch: 'shed', stacksRel: [] },
	smokejumper: { w: 1.7, d: 1.35, arch: 'monitor', stacksRel: [], vent: true },
	steadyhand: { w: 1.6, d: 1.25, arch: 'gableY', stacksRel: [] },
	pandorras_box: { w: 1.5, d: 1.2, arch: 'shed', stacksRel: [] },
	ghostlap: { w: 1.5, d: 1.2, arch: 'shed', stacksRel: [] },
	'pdm-loop': { w: 1.5, d: 1.2, arch: 'gableY', stacksRel: [] },
};

const DEFAULT_STRIP_ARCHETYPE: StripArchetype = { w: 1.6, d: 1.3, arch: 'shed', stacksRel: [], vent: true };

const STRIP_GRID_COLS = 3;
const STRIP_GRID_X0 = 0.6;
const STRIP_GRID_Y0 = 0.45;
const STRIP_GRID_CELL_W = 4.6;
// Deep enough that a row of buildings never visually collides with the
// row above — cubby (the largest archetype, always row 0) is nearly 2x
// STRIP_MAX_STOREYS tall with twin chimneys, so this needs much more
// clearance than the footprint depth (d) alone would suggest once the
// isometric projection's height contribution is accounted for.
export const STRIP_GRID_CELL_D = 5.4;

/** Places a week's active repos (already ordered, e.g. by lines added
 * descending) into a wrapping `STRIP_GRID_COLS`-column grid rather than
 * one long single-row line — reads as a proper yard, not a vanishing
 * point, once a week has more than 3-4 active repos. Every repo gets an
 * entry: known ones keep their hand-tuned archetype, anything else falls
 * back to DEFAULT_STRIP_ARCHETYPE. */
export function layoutStripGrid(repoNames: string[]): Record<string, StripLayoutEntry> {
	const out: Record<string, StripLayoutEntry> = {};
	repoNames.forEach((repo, i) => {
		const archetype = STRIP_ARCHETYPES[repo] ?? DEFAULT_STRIP_ARCHETYPE;
		const col = i % STRIP_GRID_COLS;
		const row = Math.floor(i / STRIP_GRID_COLS);
		const x = STRIP_GRID_X0 + col * STRIP_GRID_CELL_W;
		const y = STRIP_GRID_Y0 + row * STRIP_GRID_CELL_D;
		out[repo] = {
			x,
			y,
			w: archetype.w,
			d: archetype.d,
			arch: archetype.arch,
			stacks: archetype.stacksRel.map(([dx, dy]) => [x + dx, y + dy]),
			furnace: archetype.furnace,
			vent: archetype.vent,
		};
	});
	return out;
}

/** Ground-plate footprint for a grid of `count` repos at
 * `STRIP_GRID_COLS` columns — wide enough for the last column, deep
 * enough for every row. */
export function stripGridFootprint(count: number): { w: number; d: number; rows: number } {
	const rows = Math.max(1, Math.ceil(count / STRIP_GRID_COLS));
	const cols = Math.min(count, STRIP_GRID_COLS);
	return {
		w: STRIP_GRID_X0 + cols * STRIP_GRID_CELL_W,
		d: STRIP_GRID_Y0 + (rows - 1) * STRIP_GRID_CELL_D + 2.6,
		rows,
	};
}
