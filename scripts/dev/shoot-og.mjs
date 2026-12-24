#!/usr/bin/env node
// Capture public/og-image.png (1200x630) from the home page's arrival screen.
// Run `npm run build` first.
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const dist = resolve('dist');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
	let p = join(dist, new URL(q.url, 'http://x').pathname);
	if (p.endsWith('/')) p += 'index.html';
	if (!p.startsWith(dist) || !existsSync(p)) return r.writeHead(404).end();
	r.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
}).listen(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
	await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'networkidle' });
	await page.waitForSelector('.fy-tree[data-live]');
	await page.addStyleTag({ content: '.fy-bar nav,.fy-tree__cue,.fy-tree__actions,.fy-tree__copy .ds-lead{display:none!important}.fy-tree__copy h1{font-size:57px!important}.fy-tree__copy{width:600px!important;left:56px!important}.fy-bar__name{font-size:26px!important}.fy-bar__row{padding:14px 56px!important}' });
	await page.waitForTimeout(1500);
	await page.screenshot({ path: 'public/og-image.png' });
} finally {
	await browser.close();
	server.close();
}
