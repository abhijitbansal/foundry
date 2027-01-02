import { describe, it, expect } from 'vitest';
import { appsProjects, aiToolingProjects, foundationProjects } from '../../src/data/projects';

const allProjects = [...appsProjects, ...aiToolingProjects, ...foundationProjects];

describe('projects.ts data integrity', () => {
	it('has exactly twenty-three projects across the three groups', () => {
		expect(allProjects).toHaveLength(23);
	});

	// Projects.astro renders these three groups under their own headings. A total-only
	// assertion passes when a project silently moves between groups, so pin
	// the split too.
	it('keeps the three-group split Projects.astro renders', () => {
		expect({
			apps: appsProjects.length,
			aiTooling: aiToolingProjects.length,
			foundation: foundationProjects.length,
		}).toEqual({ apps: 5, aiTooling: 16, foundation: 2 });
	});

	it('marks the unreleased private repos as coming soon', () => {
		const comingSoon = ['jarvis', 'job-finder', 'pandorras_box', 'ghostlap', 'pdm-loop'];
		const status = (repo: string) => allProjects.find((p) => p.repo === repo)?.status;
		expect(comingSoon.map(status)).toEqual(comingSoon.map(() => 'coming-soon'));
	});

	it('every public (private:false) project has at least one of repoUrl/siteUrl set', () => {
		for (const project of allProjects.filter((p) => !p.private)) {
			expect(
				Boolean(project.repoUrl || project.siteUrl),
				`${project.name} is private:false but has neither repoUrl nor siteUrl`,
			).toBe(true);
		}
	});

	it('every private (private:true) project has neither repoUrl nor siteUrl', () => {
		for (const project of allProjects.filter((p) => p.private)) {
			expect(
				Boolean(project.repoUrl || project.siteUrl),
				`${project.name} is private:true but has a repoUrl or siteUrl set`,
			).toBe(false);
		}
	});

	it('never links to the source of a repo that is private on GitHub', () => {
		// Purix, Cubby, Paperix, Floorprint and beast_explainer have public sites but private repos.
		for (const repo of ['purix', 'cubby', 'doc-scan', 'floorprint', 'beast_explainer']) {
			const p = allProjects.find((x) => x.repo === repo)!;
			expect(p.repoUrl, repo).toBeUndefined();
			expect(p.siteUrl, repo).toBeTruthy();
		}
	});
});
