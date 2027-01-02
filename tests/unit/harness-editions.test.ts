import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildHall, buildLifecycle, buildTracker } from '../../src/lib/harness-svg';
import { CURRENT, DECEMBER_2026 } from '../../src/lib/harness-editions';

const dir = resolve(__dirname, '../../src/components/harness/archive/2026-12');

describe('harness editions', () => {
	it.each([['current', CURRENT], ['December', DECEMBER_2026]] as const)('the %s figures draw that edition, with its date', (_, edition) => {
		const conveyor = buildLifecycle(edition);
		for (const [name, , note] of edition.stations.flatMap((s) => s.chips)) {
			expect(conveyor).toContain(`>${name}<`);
			if (note) expect(conveyor).toContain(`>${note}<`);
		}
		expect(buildHall(false, edition)).toContain(`>${edition.date}<`);
		expect(buildTracker(edition)).toContain(`${edition.tracker} · ${edition.date}`);
	});

	it('the December edition stays as it was', () => {
		expect(DECEMBER_2026.date).toBe('2026-12-23');
		expect(DECEMBER_2026.tracker).toBe('now 62 open · 173 archived');
		const conveyor = buildLifecycle(DECEMBER_2026);
		expect(conveyor).toContain('>5 at most<');
		expect(conveyor).not.toContain('ask-with-tool');
	});

	it('no archived section draws the current edition', () => {
		const files = readdirSync(dir);
		expect(files.length).toBeGreaterThan(0);
		for (const f of files) expect(readFileSync(resolve(dir, f), 'utf8'), f).not.toMatch(/\bCURRENT\b/);
	});
});
