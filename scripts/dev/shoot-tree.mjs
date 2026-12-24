#!/usr/bin/env node
// Screenshot the built site in one browser: the climb at scroll checkpoints
// and every page, in both themes. Run `npm run build` first.
//   node scripts/dev/shoot-tree.mjs [--only home|pages] [--widths 390,1440] [--themes light,dark] [--stops 0,1,2.6]
// PNGs land in .scratch/shots/. Exits 1 on any page error or failed request.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const only = arg('only', 'all');
const widths = arg('widths', '390,1440').split(',').map(Number);
const themes = arg('themes', 'light,dark').split(',');
const stops = arg('stops', '0,0.85,1.6,3.2,4.6,6.05').split(',').map(Number);
const dist = resolve('dist');
const out = resolve('.scratch/shots');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
	let p = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
	if (p.endsWith('/')) p += 'index.html';
	if (!p.startsWith(dist) || !existsSync(p)) return res.writeHead(404).end();
	res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
	for (const theme of themes) for (const width of widths) {
		const height = width < 700 ? 844 : 900;
		const page = await browser.newPage({ viewport: { width, height }, colorScheme: theme, deviceScaleFactor: 1 });
		page.on('pageerror', (e) => errors.push(`${theme} ${width}: ${e.message}`));
		page.on('console', (m) => m.type() === 'error' && errors.push(`${theme} ${width}: ${m.text()}`));
		if (only !== 'pages') {
			await page.goto(base, { waitUntil: 'networkidle' });
			await page.waitForSelector('.fy-tree[data-live]', { timeout: 15000 });
			for (const s of stops) {
				await page.evaluate((y) => window.scrollTo({ top: y * innerHeight, behavior: 'instant' }), s);
				await page.waitForTimeout(1500);
				await page.screenshot({ path: join(out, `home-${theme}-${width}-${s}.png`) });
			}
			await page.evaluate(() => document.getElementById('projects').scrollIntoView({ behavior: 'instant' }));
			await page.waitForTimeout(300);
			await page.screenshot({ path: join(out, `home-${theme}-${width}-projects.png`) });
			await page.evaluate(() => document.getElementById('notes').scrollIntoView({ behavior: 'instant' }));
			await page.waitForTimeout(300);
			await page.screenshot({ path: join(out, `home-${theme}-${width}-notes.png`) });
		}
		if (only !== 'home') for (const p of ['updates', 'telemetry', 'harness', 'craft', '404.html']) {
			await page.goto(`${base}/${p}${p.includes('.') ? '' : '/'}`, { waitUntil: 'networkidle' });
			await page.screenshot({ path: join(out, `${p.replace('.html', '')}-${theme}-${width}.png`) });
			const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
			if (wide > 0) errors.push(`${p} ${width}: ${wide}px sideways overflow`);
		}
		await page.close();
	}
} finally {
	await browser.close();
	server.close();
}
console.log(errors.length ? errors.join('\n') : 'no page errors');
process.exit(errors.length ? 1 : 0);
