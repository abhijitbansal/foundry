#!/usr/bin/env node
// Did the week reach the site? A green build only proves the pages compile.
// Run after `npm run build`: node scripts/weekly/check_build.mjs [2026-W51]
// Defaults to the newest week in data/weekly/. Used by run_weekly.sh and CI.
import { readdirSync, readFileSync } from 'node:fs';

const weeks = readdirSync('data/weekly').filter((f) => /^\d{4}-W\d\d\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();
const week = process.argv[2] ?? weeks.at(-1);
const read = (p) => readFileSync(`dist/${p}`, 'utf8');
const digest = JSON.parse(readFileSync(`data/weekly/${week}.json`, 'utf8'));
const lines = digest.repos.reduce((s, r) => s + r.lines_added, 0).toLocaleString('en-US');
const [updates, tree, llms, home] = ['updates/index.html', 'tree.txt', 'llms.txt', 'index.html'].map(read);
const row = tree.split('\n').find((l) => l.includes(week)) ?? '';
const last = JSON.parse(readFileSync(`data/weekly/${weeks.at(-1)}.json`, 'utf8'));

const checks = {
	[`updates/ has an entry for ${week}`]: updates.includes(`id="${week}"`),
	[`the tree has a row for ${week} with its ${lines} lines`]: row.includes(` ${lines} `),
	[`the tree has all ${weeks.length} weeks`]: weeks.every((w) => tree.includes(w)),
	[`llms.txt runs to ${last.week_end}`]: llms.includes(last.week_end),
	'the home page has a leaf for every week': (home.match(/data-label="Week/g) ?? []).length === weeks.length,
};
const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
for (const name of failed) console.error(`FAIL ${name}`);
if (failed.length) process.exit(1);
console.log(`ok   ${week} is on the site (${Object.keys(checks).length} checks)`);
