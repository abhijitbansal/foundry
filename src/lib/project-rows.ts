// project-rows.ts — joins projects.ts to the ledger and the weekly record
// for the home page's project list.
import type { Project, ProjectStatus } from '../data/projects.types';
import type { LedgerEntry } from './repo-ledger';

export interface ProjectLink { label: string; href: string }
export interface ProjectRow {
	repo: string;
	name: string;
	use: string;
	stack: string;
	/** A floor (see repo-ledger.ts); null when nothing is recorded yet. */
	lines: number | null;
	status: ProjectStatus;
	statusLabel: string;
	links: ProjectLink[];
	isPrivate: boolean;
}

const STATUS_LABEL: Record<ProjectStatus, string> = {
	active: 'Active',
	'recently-active': 'Resting',
	'heating-up': 'Heating up',
	'coming-soon': 'Coming soon',
};
const stripArrow = (s: string): string => s.replace(/\s*↗\s*$/, '');

export function projectLinks(p: Project): ProjectLink[] {
	const links: ProjectLink[] = [];
	if (p.siteUrl) links.push({ label: stripArrow(p.siteLabel ?? new URL(p.siteUrl).hostname.replace(/^www\./, '')), href: p.siteUrl });
	if (p.extraLink) links.push({ label: stripArrow(p.extraLink.label), href: p.extraLink.url });
	if (p.repoUrl) links.push({ label: 'Source', href: p.repoUrl });
	return links;
}

export function projectRows(projects: Project[], ledger: LedgerEntry[]): ProjectRow[] {
	const byRepo = new Map(ledger.map((e) => [e.repo, e]));
	return projects.map((p) => ({
		repo: p.repo,
		name: p.name,
		use: p.blurb,
		stack: p.tech,
		lines: byRepo.get(p.repo)?.lines || null,
		status: p.status,
		statusLabel: STATUS_LABEL[p.status],
		links: projectLinks(p),
		isPrivate: p.private,
	}));
}
