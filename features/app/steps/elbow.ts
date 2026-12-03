import { Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** Points all along the line as drawn, on screen, a couple of pixels apart. */
const along = (w: AppWorld) => w.page.locator('.ff-line .ff-stroke').first().evaluate((el: SVGGeometryElement) => {
  const m = el.getScreenCTM()!, len = el.getTotalLength(), out: { x: number; y: number }[] = [];
  for (let d = 0; d <= len; d += 2) { const p = el.getPointAtLength(d); out.push({ x: p.x * m.a + m.e, y: p.y * m.d + m.f }); }
  return out;
});
const inside = (p: { x: number; y: number }, b: { x: number; y: number; width: number; height: number }) => p.x > b.x + 1 && p.x < b.x + b.width - 1 && p.y > b.y + 1 && p.y < b.y + b.height - 1;
const pathData = (w: AppWorld) => w.page.locator('.ff-line .ff-stroke').first().getAttribute('d');

Then('the line passes through {string}', async function (this: AppWorld, label: string) {
  const box = await this.box(label); assert.ok((await along(this)).some(p => inside(p, box)), `the line does not pass through ${label}`);
});
Then('the line keeps clear of {string}', async function (this: AppWorld, label: string) {
  const box = await this.box(label); assert.ok(!(await along(this)).some(p => inside(p, box)), `the line passes through ${label}`);
});
Then('the line has corners', async function (this: AppWorld) { assert.match((await pathData(this)) ?? '', / Q /); });
Then('the line has no corners', async function (this: AppWorld) { assert.doesNotMatch((await pathData(this)) ?? '', / Q /); });
Then('the line stores the route {string}', async function (this: AppWorld, route: string) {
  const line = (await this.stored()).model.shapes.find((s: { bends?: unknown }) => 'bends' in s);
  assert.equal(line?.style?.route, route);
});
Then('the line runs straight into its arrowhead', async function (this: AppWorld) {
  // the last straight stretch of the drawn line, after its last rounded corner, before the arrowhead
  const d = (await pathData(this)) ?? '', nums = d.split(/[ ,]+/).filter(t => /^-?[\d.]+$/.test(t)).map(Number);
  const [x1, y1, x2, y2] = nums.slice(-4), run = Math.abs(x2 - x1) + Math.abs(y2 - y1);
  assert.ok(run >= 5, `the line turns just ${run.toFixed(1)} before its arrowhead: ${d}`);
});
