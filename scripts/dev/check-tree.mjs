#!/usr/bin/env node
// Exercise every live tree in a real browser: climb, hover, drag, labels, theme,
// the easter eggs, the text pages, and the no-JS / reduced-motion poster. Run
// `npm run build` first. The groups run side by side in one browser; the frame
// rate is measured last, with nothing else open.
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
const errors = [];
const external = [];
const open = async () => {
	const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
	p.on('pageerror', (e) => errors.push(e.message));
	p.on('request', (r) => !r.url().startsWith(base) && !r.url().startsWith('data:') && external.push(r.url()));
	return p;
};

async function home() {
	const page = await open();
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
	await page.mouse.move(560, 800); // clear of the saw line on the trunk
	await page.mouse.down();
	await page.mouse.move(860, 800, { steps: 8 });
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
	await page.close();
}

/** Inner pages: each grows its own tree. */
async function pages() {
	const inner = await open();
	const now = () => inner.locator('[data-c-week]').textContent();
	for (const p of ['harness/', 'harness/2026-12/', 'craft/', '404.html']) {
		await inner.goto(base + p, { waitUntil: 'load' });
		const live = await inner.waitForSelector('.fy-stage[data-live]', { timeout: 8000 }).then(() => true, () => false);
		check(`${p} has a live tree`, live);
	}
	await inner.goto(base + 'updates/', { waitUntil: 'load' });
	await inner.waitForSelector('.fy-stage[data-live]');
	await inner.waitForTimeout(1500);
	const early = await now();
	await inner.waitForTimeout(5600);
	check('updates: the tree grows to the latest week', early !== (await now()) && (await now()) === `Week ${Number((await inner.locator('article[data-week]').first().getAttribute('id')).split('W')[1])}`, `${early} then ${await now()}`);
	for (const i of [6, 15]) {
		const id = await inner.locator('article[data-week]').nth(i).getAttribute('id');
		await inner.evaluate((x) => document.getElementById(x).scrollIntoView({ behavior: 'instant' }), id);
		await inner.waitForTimeout(1900);
		check(`updates: reading ${id} takes the tree back to it`, (await now()) === `Week ${Number(id.split('W')[1])}`, await now());
	}
	await inner.goto(base + 'telemetry/', { waitUntil: 'load' });
	await inner.waitForSelector('.fy-stage[data-live]');
	await inner.locator('[data-range]').fill('5');
	await inner.waitForTimeout(1900);
	const few = await inner.locator('.fy-tree__label[data-on]').count();
	const at5 = await now();
	await inner.locator('[data-play]').click();
	await inner.waitForTimeout(7000);
	const many = await inner.locator('.fy-tree__label[data-on]').count();
	check('telemetry: the slider and replay move the grove', at5 !== (await now()) && many > few, `${few} trees named at ${at5}, ${many} at ${await now()}`);
	await inner.evaluate(() => { globalThis.gl = document.querySelector('.fy-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); globalThis.gl.loseContext(); });
	await inner.waitForTimeout(400);
	const lost = await inner.locator('.fy-stage[data-live]').count();
	await inner.evaluate(() => globalThis.gl.restoreContext());
	await inner.waitForTimeout(900);
	check('a lost GPU context comes back', lost === 0 && (await inner.locator('.fy-stage[data-live]').count()) === 1);
	await inner.close();
}

async function eggs() {
	const page = await open();
	const gotten = (id) => page.locator(`[data-secret="${id}"][data-got]`).count();
	const felled = () => page.locator('.fy-tree[data-felled]').count();
	await page.goto(base, { waitUntil: 'load' });
	await page.waitForSelector('[data-saw][data-on]');
	await page.locator('[data-saw]').focus();
	await page.keyboard.press('Enter');
	await page.waitForSelector('[data-stump]:not([hidden])');
	check('eggs: the saw line fells the tree, by keyboard', (await felled()) === 1 && (await gotten('timber')) === 1);
	const said = () => page.locator('[data-stump] p').innerText();
	const first = await said();
	await page.mouse.move(720, 400); // a resting mouse must not hold the slider
	await page.waitForTimeout(150);
	const rested = await page.locator('[data-ring]').inputValue();
	await page.keyboard.press('ArrowLeft');
	await page.waitForTimeout(150);
	check('eggs: arrow keys step through the rings', first !== (await said()) && Number(await page.locator('[data-ring]').inputValue()) === Number(rested) - 1, (await said()).slice(0, 40));
	await page.keyboard.press('Escape');
	await page.waitForSelector('[data-saw][data-on]');
	await page.waitForTimeout(200);
	check('eggs: it grows back, with focus on the saw line again', (await felled()) === 0 && (await page.evaluate(() => document.activeElement.hasAttribute('data-saw'))));
	await page.evaluate(() => scrollTo({ top: innerHeight * 3, behavior: 'instant' }));
	await page.waitForTimeout(700);
	await page.keyboard.type('timber');
	await page.waitForSelector('[data-stump]:not([hidden])');
	check('eggs: typing timber works from further down', (await felled()) === 1);
	await page.evaluate(() => scrollTo({ top: innerHeight * 3, behavior: 'instant' }));
	await page.waitForTimeout(700);
	check('eggs: scrolling away stands it up', (await felled()) === 0);
	await page.goto(`${base}craft/`, { waitUntil: 'load' });
	await page.waitForSelector('.fy-stage[data-live]');
	const box = await page.locator('.fy-stage canvas').boundingBox();
	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + box.width - 5, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width - 1000, y, { steps: 20 });
	await page.mouse.up();
	for (const word of ['winter', 'heartwood', 'plans']) await page.keyboard.type(word);
	await page.mouse.move(box.x + box.width / 2, y);
	await page.mouse.down();
	await page.waitForTimeout(1000);
	await page.mouse.up();
	for (let i = 0; i < 3; i++) await page.locator('button[title*="touchmark"]').first().click();
	for (const id of ['gust', 'anvil', 'flock', 'seasons', 'machine', 'plans', 'timber']) check(`eggs: ${id} is ticked off in the footer`, (await gotten(id)) === 1);
	await page.close();
}

async function text() {
	const get = async (p) => (await fetch(base + p)).text();
	const [llms, tree, up] = await Promise.all(['llms.txt', 'tree.txt', 'updates/'].map(get));
	const latest = up.match(/id="(\d{4}-W\d\d)"/)?.[1] ?? 'none';
	check('llms.txt and tree.txt reach the latest week', llms.includes('## Pages') && tree.includes(latest), latest);
}

async function fallbacks() {

	for (const [name, opts] of [['no-js', { javaScriptEnabled: false }], ['reduced-motion', { reducedMotion: 'reduce' }]]) {
		const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', ...opts });
		await p.goto(base, { waitUntil: 'networkidle' });
		await p.screenshot({ path: join(out, `${name}.png`) });
		const box = await p.locator('#top').boundingBox();
		check(`${name}: one screen, not the climb`, Math.round(box.height) === 900, Math.round(box.height));
		await p.close();
	}
}

async function frames() {
	const page = await open();
	await page.goto(base, { waitUntil: 'load' });
	await page.waitForSelector('.fy-tree[data-live]');
	const fps = await page.evaluate(async () => {
		scrollTo({ top: innerHeight * 5, behavior: 'instant' });
		await new Promise((r) => setTimeout(r, 800));
		let k = 0; const t0 = performance.now();
		await new Promise((r) => requestAnimationFrame(function f() { k++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(); }));
		return k / 2;
	});
	check('holds 50 frames a second late in the climb', fps >= 50, Math.round(fps));
	await page.close();
}

try {
	await Promise.all([home(), pages(), eggs(), text(), fallbacks()]);
	await frames();
	check('no request leaves the site', external.length === 0, external[0] ?? '');
	check('no page errors', errors.length === 0, errors[0] ?? '');
} finally {
	await browser.close();
	server.close();
}
process.exit(failed ? 1 : 0);
