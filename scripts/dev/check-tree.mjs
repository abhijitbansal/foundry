#!/usr/bin/env node
// Exercise the tree in a real browser: climb, hover, drag, labels, theme,
// both eggs, and the no-JS / reduced-motion poster. Run `npm run build` first.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const dist = resolve('dist');
const out = resolve('.scratch/shots');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
	let p = join(dist, new URL(q.url, 'http://x').pathname);
	if (p.endsWith('/')) p += 'index.html';
	if (!p.startsWith(dist) || !existsSync(p)) return r.writeHead(404).end();
	r.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' }).end(readFileSync(p));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;
let failed = 0;
const check = (name, ok, got = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got === '' ? '' : ` (${got})`}`); };
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
	const errors = [];
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
	page.on('pageerror', (e) => errors.push(e.message));
	const external = [];
	page.on('request', (r) => !r.url().startsWith(base) && !r.url().startsWith('data:') && external.push(r.url()));
	const to = async (s) => { await page.evaluate((y) => scrollTo({ top: y * innerHeight, behavior: 'instant' }), s); await page.waitForTimeout(1300); };
	const week = () => page.locator('[data-c-week]').textContent();
	await page.goto(base, { waitUntil: 'networkidle' });
	await page.waitForSelector('.fy-tree[data-live]');
	const n = await page.locator('[data-rail] a').count();

	await to(1 + 9.5 * 0.17);
	check('scrolling to the tenth week captions it', (await week()) === (await page.locator('[data-rail] a').nth(9).getAttribute('data-label')), await week());
	await page.locator('[data-rail] a').nth(20).click();
	await page.waitForTimeout(2600);
	check('a rail leaf scrolls to its week', (await week()) === (await page.locator('[data-rail] a').nth(20).getAttribute('data-label')), await week());

	await to(1 + n * 0.17 + 0.9);
	const names = await page.locator('.fy-tree__label[data-on]').allTextContents();
	const limbs = await page.locator('.fy-tree__label').count();
	check('the canopy names at least 14 limbs', names.length >= 14, `${names.length} of ${limbs}`);
	const where = () => page.locator('.fy-tree__label[data-on]').first().evaluate((e) => e.style.transform);
	const before = await where();
	await page.mouse.move(700, 800);
	await page.mouse.down();
	await page.mouse.move(1000, 800, { steps: 8 });
	await page.mouse.up();
	await page.waitForTimeout(900);
	check('dragging turns the tree', (await where()) !== before);
	let tip = '';
	for (let x = 480; x < 960 && !tip; x += 40) for (let y = 180; y < 700 && !tip; y += 60) {
		await page.mouse.move(x, y);
		await page.waitForTimeout(35);
		if (await page.locator('[data-tip][data-on]').count()) tip = await page.locator('[data-tip]').innerText();
	}
	check('hovering foliage names the project and week', /lines/.test(tip), tip.replace(/\n/g, ' '));

	await page.mouse.move(1200, 640);
	await page.mouse.down();
	await page.waitForTimeout(2700);
	await page.screenshot({ path: join(out, 'egg-gust.png') });
	await page.mouse.up();
	await page.waitForTimeout(4500);
	await page.keyboard.type('plans');
	await page.waitForTimeout(1200);
	await page.screenshot({ path: join(out, 'egg-plans.png') });
	await page.keyboard.press('Escape');

	const sky = () => page.locator('[data-stage]').evaluate((e) => e.style.getPropertyValue('--sky'));
	const day = await sky();
	await page.click('#fy-theme-btn');
	await page.waitForTimeout(900);
	check('the theme button changes the sky', (await sky()) !== day, await sky());
	const label = page.locator('.fy-tree__label[data-on][href]').first();
	const href = await label.getAttribute('href');
	await label.click();
	await page.waitForTimeout(1200);
	const top = await page.locator(`[id="${href.slice(1)}"]`).evaluate((e) => e.getBoundingClientRect().top);
	check('a label lands on its project, clear of the bar', top >= 60 && top < 400, `${href} at ${Math.round(top)}px`);
	const fps = await page.evaluate(async () => {
		scrollTo({ top: innerHeight * 5, behavior: 'instant' });
		await new Promise((r) => setTimeout(r, 800));
		let k = 0; const t0 = performance.now();
		await new Promise((r) => requestAnimationFrame(function f() { k++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(); }));
		return k / 2;
	});
	check('holds 50 frames a second late in the climb', fps >= 50, Math.round(fps));
	check('no request leaves the site', external.length === 0, external[0] ?? '');
	check('no page errors', errors.length === 0, errors[0] ?? '');
	await page.close();

	for (const [name, opts] of [['no-js', { javaScriptEnabled: false }], ['reduced-motion', { reducedMotion: 'reduce' }]]) {
		const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', ...opts });
		await p.goto(base, { waitUntil: 'networkidle' });
		await p.screenshot({ path: join(out, `${name}.png`) });
		const box = await p.locator('#top').boundingBox();
		check(`${name}: one screen, not the climb`, Math.round(box.height) === 900, Math.round(box.height));
		await p.close();
	}
} finally {
	await browser.close();
	server.close();
}
process.exit(failed ? 1 : 0);
