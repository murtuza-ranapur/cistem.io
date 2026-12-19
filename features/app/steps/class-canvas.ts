import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** The group a class is drawn in, found by the name in its header. */
const classGroup = (w: AppWorld, name: string) => w.page.locator('g[data-shape]', { has: w.page.locator('.cl-name', { hasText: new RegExp(`^${name}$`) }) });
const boxOf = async (w: AppWorld, name: string) => (await classGroup(w, name).locator('.ff-body').boundingBox())!;

Then('the class {string} reads {string}', async function (this: AppWorld, name: string, text: string) {
  const lines = await classGroup(this, name).locator('text').evaluateAll(els => els.map(e => (e.textContent ?? '').replace(/\s+/g, ' ').trim()));
  assert.equal(lines.join(' | '), text);
});
Then('the name {string} is written {int} time(s) on the canvas', async function (this: AppWorld, name: string, n: number) {
  const all = await this.page.locator('#ffSvg text').evaluateAll(els => els.map(e => (e.textContent ?? '').trim()));
  assert.equal(all.filter(t => t === name).length, n);
});
Then('the class {string} is taller than the class {string}', async function (this: AppWorld, a: string, b: string) {
  assert.ok((await boxOf(this, a)).height > (await boxOf(this, b)).height);
});
Then('every line of the class {string} is inside its box', async function (this: AppWorld, name: string) {
  const b = await boxOf(this, name);
  for (const t of await classGroup(this, name).locator('text').all()) {
    const r = (await t.boundingBox())!;
    assert.ok(r.x >= b.x && r.x + r.width <= b.x + b.width + 0.5 && r.y >= b.y && r.y + r.height <= b.y + b.height + 0.5, `"${await t.textContent()}" runs outside the box`);
  }
});
const endLabel = (w: AppWorld, id: string, which: string) => w.page.locator(`[data-shape="${id}"] [data-end-label="${which}"]`);
Then('the line {string} reads {string} at its start and {string} at its end', async function (this: AppWorld, id: string, start: string, end: string) {
  assert.deepEqual([await endLabel(this, id, 'start').textContent(), await endLabel(this, id, 'end').textContent()], [start, end]);
});
Then('the number at the start of {string} is beside {string} and the number at its end beside {string}', async function (this: AppWorld, id: string, from: string, to: string) {
  // beside: within 30 pixels of the box's edge, and not on top of the box
  const near = async (which: string, name: string) => {
    const t = (await endLabel(this, id, which).boundingBox())!, b = await boxOf(this, name);
    const gapX = Math.max(b.x - (t.x + t.width), t.x - (b.x + b.width), 0), gapY = Math.max(b.y - (t.y + t.height), t.y - (b.y + b.height), 0);
    assert.ok(gapX + gapY > 0, `the number at the ${which} is on top of ${name}: ${JSON.stringify(t)} in ${JSON.stringify(b)}`);
    assert.ok(Math.hypot(gapX, gapY) < 30, `the number at the ${which} is ${Math.round(Math.hypot(gapX, gapY))} pixels from ${name}`);
  };
  await near('start', from); await near('end', to);
});

// Selecting opens the details panel, which moves the view over; a drag begun before that is done starts in the wrong place.
When('the view has come to rest', async function (this: AppWorld) { await this.steadyView(); });
