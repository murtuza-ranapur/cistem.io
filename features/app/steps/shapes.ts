/** Steps about the plain shapes whose outline is not their box: where a line meets them, and what they are held by. */
import { Given, Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

async function openFreeForm(w: AppWorld, shapes: unknown[]) {
  await w.page.goto(w.base + '/app'); await w.page.waitForSelector('#app');
  const model = { id: 'c', formatVersion: 4, kind: 'freeform', shapes, kinds: {} };
  await w.openIo(); await w.page.fill('#json', JSON.stringify({ version: 4, kind: 'freeform', meta: { title: 'Shapes' }, layout: {}, model })); await w.page.click('#loadJson');
  await w.page.waitForSelector('#ffSvg');
  await w.fit(); await w.settle();
}

Given('a free-form canvas with a triangle at {int}, {int} and a line onto its left side', async function (this: AppWorld, x: number, y: number) {
  await openFreeForm(this, [
    { id: 'up', definition: 'triangle', location: { x, y }, size: { width: 96, height: 80 }, label: 'Up' },
    // no arrowhead, so the stroke itself runs all the way to where the line ends
    { id: 'l', definition: 'arrow', location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, bends: [], startLocation: { x: x - 160, y: y + 40 }, end: { shape: 'up', surface: 'left', position: 0.5 }, style: { endMarker: 'none' } },
  ]);
});

Then('the line ends at {int}, {int}', async function (this: AppWorld, x: number, y: number) {
  const d = (await this.page.locator('.ff-line .ff-stroke').first().getAttribute('d')) ?? '';
  const [endX, endY] = d.split(/[ ,]+/).filter(t => /^-?[\d.]+$/.test(t)).map(Number).slice(-2);
  assert.ok(Math.abs(endX - x) < 0.5 && Math.abs(endY - y) < 0.5, `the line is drawn ${d}`);
});

/** The box a shape with an open outline is held by. */
const heldBy = async (w: AppWorld, label: string) => { const b = await w.shape(label).locator('.ff-hit').boundingBox(); assert.ok(b, `"${label}" has no box to hold it by`); return b; };

When('I drag the divider {string} from just below its line by {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number) {
  const b = await heldBy(this, label); this.was = { x: b.x, y: b.y };
  const x = b.x + b.width / 4, y = b.y + b.height / 2 + 5;          // five below the rule: on nothing that is drawn
  await this.page.mouse.move(x, y); await this.page.mouse.down();
  await this.page.mouse.move(x + 6, y + 6); await this.page.mouse.move(x + dx, y + dy, { steps: 10 });
  await this.page.mouse.up(); await this.settle();
});
Then('the divider {string} has moved right and down', async function (this: AppWorld, label: string) {
  const b = await heldBy(this, label);
  assert.ok(this.was && b.x > this.was.x + 40 && b.y > this.was.y + 20, `was ${JSON.stringify(this.was)}, now ${b.x}, ${b.y}`);
});
