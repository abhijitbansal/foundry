import { describe, it, expect } from 'vitest';
import { projectLinks, projectRows } from '../../src/lib/project-rows';
import { toLedger } from '../../src/lib/repo-ledger';
import type { Project } from '../../src/data/projects.types';

const p = (over: Partial<Project>): Project => ({ name: 'X', repo: 'x', status: 'active', blurb: 'b', tech: 't', private: false, repoUrl: 'https://github.com/a/x', ...over });
const ledger = toLedger([{ repo: 'small', sessions: 1, lines_added: 5, out_tokens: 0 }, { repo: 'cubby', sessions: 2, lines_added: 900, out_tokens: 0 }, { repo: 'empty', sessions: 1, lines_added: 0, out_tokens: 0 }]);

describe('toLedger', () => {
	it('ranks by lines, biggest first', () => expect(ledger.map((e) => e.repo)).toEqual(['cubby', 'small', 'empty']));
});

describe('projectRows', () => {
	it('carries recorded lines, and null for a repo with none', () => {
		expect(projectRows([p({ repo: 'cubby' }), p({ repo: 'brand-new' }), p({ repo: 'empty' })], ledger).map((r) => r.lines)).toEqual([900, null, null]);
	});
	it('labels every status', () => {
		const rows = projectRows((['active', 'recently-active', 'heating-up', 'coming-soon'] as const).map((status) => p({ status })), []);
		expect(rows.map((r) => r.statusLabel)).toEqual(['Active', 'Resting', 'Heating up', 'Coming soon']);
	});
	it('gives a private build no links', () => {
		const [row] = projectRows([p({ private: true, repoUrl: undefined })], []);
		expect(row).toMatchObject({ isPrivate: true, links: [] });
	});
});

describe('projectLinks', () => {
	it('site first (its label without the arrow), then the extra link, then source', () => {
		expect(projectLinks(p({ siteUrl: 'https://gotcubby.com', siteLabel: 'gotcubby.com ↗', repoUrl: 'https://github.com/a/c', extraLink: { url: 'https://d', label: 'digest ↗' } }))).toEqual([
			{ label: 'gotcubby.com', href: 'https://gotcubby.com' },
			{ label: 'digest', href: 'https://d' },
			{ label: 'Source', href: 'https://github.com/a/c' },
		]);
	});

	it('falls back to the host when a site has no label', () => {
		expect(projectLinks(p({ siteUrl: 'https://www.example.com/x', repoUrl: undefined }))).toEqual([{ label: 'example.com', href: 'https://www.example.com/x' }]);
	});
});
