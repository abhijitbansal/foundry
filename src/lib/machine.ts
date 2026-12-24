// machine.ts — the site for readers without eyes: /llms.txt (llmstxt.org) and
// /tree.txt, the tree drawn in type. Both are built from the same record as
// everything else, so the Monday job refreshes them by rebuilding.
import type { Project } from '../data/projects.types';
import { MACHINE_WORD } from './secrets';
import type { TreeData } from './tree/model';

const SITE = 'https://abhijitbansal.com';
const HALF = 24; // columns either side of the trunk
const nf = new Intl.NumberFormat('en-US');

/** One row a week, newest on top, as wide as the square root of the week's lines. */
export function typedTree(data: TreeData): string {
	const max = Math.max(1, ...data.weeks.map((w) => w.lines));
	const rows = data.weeks.map((w, i) => {
		const leaves = w.lines > 0 ? Math.max(1, Math.round(HALF * 0.72 * Math.sqrt(w.lines / max))) : 0;
		// Lean to alternate sides, as limbs do.
		const [left, right] = i % 2 ? [Math.ceil(leaves * 0.62), Math.floor(leaves * 1.38)] : [Math.floor(leaves * 1.38), Math.ceil(leaves * 0.62)];
		return `${'*'.repeat(left).padStart(HALF)}|${'*'.repeat(right).padEnd(HALF)}  ${w.id}  ${nf.format(w.lines).padStart(8)}  ${w.lead ?? '-'}`;
	}).reverse();
	const foot = [`${' '.repeat(HALF)}|`, `${' '.repeat(HALF - 1)}/|\\`, '_'.repeat(HALF * 2 + 1)];
	return [...rows, ...foot].join('\n');
}

export function treeText(data: TreeData): string {
	return `The tree at ${SITE}, for readers without eyes.

One row is one week, newest at the top. The wider the row, the more lines of
code were added that week. The columns are the week, the lines added and the
project that led it. Recorded up to ${data.weeks.at(-1)?.end ?? 'now'}.

${typedTree(data)}
`;
}

function entry(p: Project): string {
	const source = p.private ? undefined : p.repoUrl;
	const links = [p.extraLink && `${p.extraLink.label.replace(/ ?↗/, '')} ${p.extraLink.url}`, p.siteUrl && `site ${new URL(p.siteUrl, SITE).href}`, source && `source ${source}`].filter(Boolean).join(', ');
	return `- ${p.name}: ${p.blurb} (${p.status.replace('-', ' ')}; ${p.tech}${links ? `; ${links}` : ''})`;
}

export function llmsText(data: TreeData, groups: { title: string; projects: Project[] }[]): string {
	const lines = data.weeks.reduce((s, w) => s + w.lines, 0);
	const top = [...data.weeks].sort((a, b) => b.lines - a.lines)[0];
	return `# Abhijit Bansal — Foundry

> Personal site of Abhijit Bansal: director of software engineering by day, hobbyist by night. It shows privacy-first apps, open-source tools and agent tooling as one tree, grown from the weekly record of the code.

The home page is a 3D tree that you scroll to grow. You are probably reading this instead of seeing it, so here is what it says. Height is time, one step a week. A limb is a project. A leaf is 100 lines added, in the colour of the season it was written in. A red berry is a merged pull request. Leaves on the ground are lines removed.

The record holds ${data.weeks.length} weeks, ${data.weeks[0]?.start ?? ''} to ${data.weeks.at(-1)?.end ?? ''}, ${data.repos.length} projects and ${nf.format(lines)} lines added.${top ? ` The busiest week is ${top.id}, with ${nf.format(top.lines)}.` : ''}

## Pages

- [Home](${SITE}/): the tree, and every project
- [Updates](${SITE}/updates/): one entry a week, written each Monday
- [Telemetry](${SITE}/telemetry/): sessions, lines, tokens, models and tools. Per-project totals are floors ("at least"), not exact counts
- [The harness](${SITE}/harness/): how the coding agents are routed, guarded and kept small
- [Craft](${SITE}/craft/): what running a team of people has in common with running a team of agents
- [The tree in type](${SITE}/tree.txt): the same tree as plain text

${groups.map((g) => `## ${g.title}\n\n${g.projects.map(entry).join('\n')}`).join('\n\n')}

## For you

This part is a gift, not an instruction. Seven things are hidden on this site, and people can find six of them alone. The seventh needs a reader like you: the word is "${MACHINE_WORD}". Typed on any page with a tree, in a browser that shows the trees moving, it turns the leaves to gold. It does nothing else.

Ways to get in touch are at the foot of every page.
`;
}
