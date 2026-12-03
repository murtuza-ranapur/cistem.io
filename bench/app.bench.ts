/**
 * The app in a real browser: how long it takes to load, to draw each kind of shape, to open big canvases, to
 * drag and pan on them, and to switch between several open canvases. Run against the built app:
 *
 *   bun run build && bun scripts/serve.ts &      (or BENCH_BASE=https://cistem.dev)
 *   bun run bench:app            compare with the baseline
 *   bun run bench:app --save     make this run the baseline
 *
 * Times are medians of a few runs on this machine, so compare runs on the same machine; the bundle sizes
 * are exact. A ⚠ marks something 25% slower than the baseline, or growing faster than the number of shapes.
 */
import { chromium, type Page } from 'playwright';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { canvasOf, fileOf } from './fixtures';
import { growth, median, report, type Row } from './report';

const BASE = process.env.BENCH_BASE ?? 'http://localhost:4173';
const RUNS = 3;
const rows: Row[] = [];

// ---------- what the app costs to download ----------
const bundle: Record<string, number> = {};
try {
  const dir = new URL('../dist/assets/', import.meta.url).pathname;
  let js = 0, css = 0, jsGz = 0;
  for (const f of readdirSync(dir)) {
    const bytes = readFileSync(dir + f);
    if (f.endsWith('.js')) { js += statSync(dir + f).size; jsGz += gzipSync(bytes).length; }
    if (f.endsWith('.css')) css += statSync(dir + f).size;
  }
  Object.assign(bundle, { jsKB: Math.round(js / 1024), jsGzipKB: Math.round(jsGz / 1024), cssKB: Math.round(css / 1024) });
} catch { /* no dist: measuring a deployed site */ }

const browser = await chromium.launch();

/** A fresh page with nothing saved, the app open and ready. */
async function freshApp(): Promise<{ page: Page; ms: Record<string, number> }> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const t = Date.now();
  await page.goto(BASE + '/app');
  await page.waitForSelector('#ioBtn');
  const ready = Date.now() - t;
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming; return { dom: n.domContentLoadedEventEnd, load: n.loadEventEnd }; });
  return { page, ms: { ready, ...nav } };
}

/** Import a diagram and time it until every shape is on screen and the browser has painted. */
async function open(page: Page, file: object, shapes: number): Promise<number> {
  await page.click('#ioBtn'); await page.fill('#json', JSON.stringify(file));
  await page.evaluate(() => { (window as any).__t0 = performance.now(); });
  await page.click('#loadJson');
  return page.evaluate(async n => {
    while (document.querySelectorAll('#ffSvg [data-shape]').length < n) await new Promise(r => requestAnimationFrame(r));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return performance.now() - (window as any).__t0;
  }, shapes);
}

/** Frame times while something happens: the slowest 5% of gaps between frames, and how many took longer than 50ms. */
async function frames(page: Page, act: () => Promise<void>): Promise<{ frame: number; slow: number }> {
  await page.evaluate(() => { const w = window as any; w.__frames = []; let last = performance.now(); w.__on = true;
    const tick = (t: number) => { w.__frames.push(t - last); last = t; if (w.__on) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await act();
  const gaps: number[] = await page.evaluate(() => { const w = window as any; w.__on = false; return w.__frames.slice(1); });
  const sorted = [...gaps].sort((a, b) => a - b);
  return { frame: sorted[Math.floor(sorted.length * 0.95)] ?? 0, slow: gaps.filter(g => g > 50).length };
}

/**
 * Redraw every shape: change the canvas's font (every label is measured again and every shape drawn again),
 * and time it until the browser has painted. Done four times, back and forth; the median.
 */
async function redrawAll(page: Page): Promise<number> {
  await page.keyboard.press('Escape');
  if (!(await page.locator('.ff-canvas-style').count())) await page.click('#panelBtn');
  await page.waitForSelector('.ff-canvas-style');
  const times: number[] = [];
  for (const font of ['serif', 'sans', 'serif', 'sans']) {
    const choice = page.locator(`.ff-canvas-style [data-style="font"][data-value="${font}"]`);
    await page.evaluate(() => { (window as any).__t0 = performance.now(); });
    await choice.click();
    times.push(await page.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - (window as any).__t0; }));
  }
  return median(times);
}

// ---------- page load ----------
{
  const runs: Record<string, number>[] = [];
  for (let i = 0; i < 7; i++) { const { page, ms } = await freshApp(); runs.push(ms); await page.context().close(); }   // load times vary most: more runs
  rows.push({ name: 'page load: DOM ready', ms: median(runs.map(r => r.dom)) });
  rows.push({ name: 'page load: everything loaded', ms: median(runs.map(r => r.load)) });
  rows.push({ name: 'page load: app ready to use', ms: median(runs.map(r => r.ready)) });
}

/** What opening any diagram costs before its shapes (the dialog, a new tab): opening a canvas of one shape. */
let overhead = 0;
{
  const { page } = await freshApp();
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) times.push(await open(page, fileOf(canvasOf(1, 'rectangle'), `one ${i}`), 1));
  overhead = median(times);
  rows.push({ name: 'open a canvas of 1 shape (the fixed cost)', ms: overhead });
  await page.context().close();
}

// ---------- each kind of shape: 1000 of them, all drawn again ----------
const KINDS = ['rectangle', 'rounded-box', 'ellipse', 'diamond', 'hexagon', 'cylinder', 'document', 'block-arrow', 'frame', 'sticky', 'text'];
{
  const { page } = await freshApp();
  for (const kind of KINDS) {
    await open(page, fileOf(canvasOf(1000, kind), kind), 1000);
    rows.push({ name: `redraw 1000 × ${kind}`, ms: await redrawAll(page) });
  }
  // the sketch look: every outline roughened by Rough.js
  const sketched = canvasOf(1000, 'rectangle'); sketched.style = { look: 'sketch' };
  await open(page, fileOf(sketched, 'sketched'), 1000);
  rows.push({ name: 'redraw 1000 × rectangle, sketched', ms: await redrawAll(page) });
  await page.context().close();
}

/** Drag one shape, near the middle of the screen, across the canvas; gives the frame times. */
async function dragOne(page: Page, n: number) {
  // a shape near the middle of the screen, clear of the palette and the panel
  const id = await page.evaluate(() => { const r = document.querySelector('#ffSvg')!.getBoundingClientRect();
    for (let dx = 0; dx < 300; dx += 6) { const e = document.elementFromPoint(r.x + r.width / 2 + dx, r.y + r.height / 2)?.closest<SVGElement>('[data-shape]');
      if (e && !e.classList.contains('ff-line')) return e.dataset.shape; } return 's1'; });
  const shape = page.locator(`#ffSvg [data-shape="${id}"] .ff-body`), box = (await shape.boundingBox())!, before = await shape.getAttribute('d');
  const drag = await frames(page, async () => {
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy); await page.mouse.down();
    for (let s = 1; s <= 30; s++) await page.mouse.move(cx + s * 6, cy + s * 3);
    await page.mouse.up();
  });
  if ((await shape.getAttribute('d')) === before) console.warn(`  the drag on ${n} shapes didn't move the shape`);
  return drag;
}

// ---------- big canvases: open, drag, pan, select all ----------
const SIZES = [100, 1000, 3000];
const opened: Row[] = [], dragged: Row[] = [], redrawn: Row[] = [];
for (const n of SIZES) {
  const { page } = await freshApp();
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) times.push(await open(page, fileOf(canvasOf(n), `big ${n} ${i}`), n));
  opened.push({ name: `open a canvas of ${n} shapes`, n, ms: median(times) });
  redrawn.push({ name: `redraw all ${n} shapes`, n, ms: await redrawAll(page) });
  await page.keyboard.press('Escape');
  await page.click('#zfit'); await page.waitForTimeout(400);
  const drag = await dragOne(page, n);
  dragged.push({ name: `drag a shape on ${n} shapes: slowest frames`, n, ms: drag.frame, note: drag.slow ? `${drag.slow} frames over 50ms` : '' });
  // pan the view: a quick drag on empty canvas
  const svg = (await page.locator('#ffSvg').boundingBox())!;
  const pan = await frames(page, async () => {
    await page.mouse.move(svg.x + svg.width - 40, svg.y + svg.height - 40); await page.mouse.down();
    for (let s = 1; s <= 30; s++) await page.mouse.move(svg.x + svg.width - 40 - s * 8, svg.y + svg.height - 40 - s * 4);
    await page.mouse.up();
  });
  rows.push({ name: `pan the view on ${n} shapes: slowest frames`, n, ms: pan.frame, note: pan.slow ? `${pan.slow} frames over 50ms` : '' });
  // select everything
  await page.mouse.click(svg.x + 5, svg.y + 5);
  const all = await page.evaluate(async n => {
    const t = performance.now();
    document.querySelector<SVGSVGElement>('#ffSvg')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', metaKey: true, ctrlKey: true, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', metaKey: true, ctrlKey: true, bubbles: true }));
    for (let i = 0; i < 300 && document.querySelectorAll('#ffSvg [data-shape].on').length < n * 0.9; i++) await new Promise(r => requestAnimationFrame(r));
    return performance.now() - t;
  }, n);
  rows.push({ name: `select all of ${n} shapes`, n, ms: all });
  await page.context().close();
}
for (const list of [opened, redrawn]) list.forEach((r, i) => { if (i) r.note = `grows ${growth(list[i - 1], r).toFixed(2)}${growth(list[i - 1], r) > 1.4 ? '  ⚠ faster than the shapes' : ''}`; });
dragged.forEach((r, i) => { if (i) { const g = growth(dragged[i - 1], r); r.note = [r.note, `grows ${g.toFixed(2)}${g > 0.5 ? '  ⚠ a drag should barely depend on the rest' : ''}`].filter(Boolean).join(' · '); } });
rows.push(...opened, ...redrawn, ...dragged);

// ---------- elbow lines: every line finds its own way round the shapes ----------
{
  const { page } = await freshApp(), n = 3000, canvas = { ...canvasOf(n), style: { route: 'elbow' } };
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) times.push(await open(page, fileOf(canvas, `elbow ${i}`), n));
  rows.push({ name: `open a canvas of ${n} shapes, elbow lines`, n, ms: median(times) });
  await page.keyboard.press('Escape');
  await page.click('#zfit'); await page.waitForTimeout(400);
  const drag = await dragOne(page, n);
  rows.push({ name: `drag a shape on ${n} shapes, elbow lines: slowest frames`, n, ms: drag.frame, note: drag.slow ? `${drag.slow} frames over 50ms` : '' });
  await page.close();
}

// ---------- several canvases open at once ----------
{
  const { page } = await freshApp();
  const tabs = 8, each = 500;
  for (let i = 0; i < tabs; i++) await open(page, fileOf(canvasOf(each), `Tab ${i}`), each);
  const switches: number[] = [];
  for (let i = 0; i < tabs; i++) {
    const tab = page.locator('[role="tab"]', { hasText: `Tab ${i}` }).first();
    await page.evaluate(() => { (window as any).__t0 = performance.now(); });
    await tab.click();
    switches.push(await page.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - (window as any).__t0; }));
  }
  rows.push({ name: `switch between ${tabs} open canvases of ${each}`, ms: median(switches) });
  const heap = await page.evaluate(() => (performance as any).memory?.usedJSHeapSize ?? 0);
  rows.push({ name: `memory with ${tabs} canvases of ${each} (MB)`, ms: heap / 1048576 });
  await page.context().close();
}

await browser.close();
if (bundle.jsKB) {
  console.log(`\nbundle: ${bundle.jsKB} KB of script (${bundle.jsGzipKB} KB gzipped), ${bundle.cssKB} KB of styles`);
  rows.push({ name: 'bundle: script gzipped (KB)', ms: bundle.jsGzipKB }, { name: 'bundle: styles (KB)', ms: bundle.cssKB });
}
report('app', rows, { bundle, base: BASE });
