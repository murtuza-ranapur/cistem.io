import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { toDoc } from '../../../src/kinds/sequence/convert';
import type { AppWorld } from './app';

type Spot = { x: number; y: number };
const saved = async (w: AppWorld) => toDoc((await w.stored()).model);
const lifelineX = async (w: AppWorld, id: string) => { const b = (await w.page.locator(`[data-head="${id}"] rect`).first().boundingBox())!; return b.x + b.width / 2; };
const message = (w: AppWorld, label: string) => w.page.locator('.sq-msg', { has: w.page.locator('.sq-label', { hasText: new RegExp(`^${label.replace(/[/]/g, '\\/')}$`) }) });
const lineOf = async (w: AppWorld, label: string) => (await message(w, label).locator('.sq-line').boundingBox())!;
/** Below the last message, on the lifelines' level. */
const belowLast = async (w: AppWorld) => { const ys = await w.page.locator('.sq-msg .sq-line').evaluateAll(els => els.map(e => e.getBoundingClientRect().bottom)); return Math.max(...ys) + 40; };

async function mouseDrag(w: AppWorld, from: Spot, to: Spot) {
  await w.page.mouse.move(from.x, from.y); await w.page.mouse.down();
  await w.page.mouse.move(from.x + 3, from.y + 3); await w.page.mouse.move(to.x, to.y, { steps: 12 });
  await w.page.mouse.up(); await w.settle();
}
async function fingerDrag(w: AppWorld, from: Spot, to: Spot) {
  const cdp = await w.page.context().newCDPSession(w.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, ...from }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 0, x: from.x + (to.x - from.x) * i / 10, y: from.y + (to.y - from.y) * i / 10 }] }); await w.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach(); await w.page.waitForTimeout(500);
}

When('I drag from the lifeline of {string} to the lifeline of {string} below the last message', async function (this: AppWorld, from: string, to: string) {
  const y = await belowLast(this); await mouseDrag(this, { x: await lifelineX(this, from), y }, { x: await lifelineX(this, to), y });
});
When('I drag my finger from the lifeline of {string} to the lifeline of {string} below the last message', async function (this: AppWorld, from: string, to: string) {
  await this.page.waitForTimeout(600);   // the view glides to fit on opening
  const y = await belowLast(this); await fingerDrag(this, { x: await lifelineX(this, from), y }, { x: await lifelineX(this, to), y });
});
When('I drag the message {string} below the message {string}', async function (this: AppWorld, moved: string, below: string) {
  const a = await lineOf(this, moved), b = await lineOf(this, below);
  await mouseDrag(this, { x: a.x + a.width / 2, y: a.y + a.height / 2 }, { x: a.x + a.width / 2, y: b.y + b.height / 2 + 22 });
});
When('I drag the head of {string} to the left of {string}', async function (this: AppWorld, moved: string, left: string) {
  const a = (await this.page.locator(`[data-head="${moved}"] rect`).first().boundingBox())!, b = (await this.page.locator(`[data-head="${left}"] rect`).first().boundingBox())!;
  await mouseDrag(this, { x: a.x + a.width / 2, y: a.y + a.height / 2 }, { x: b.x - 10, y: a.y + a.height / 2 });
});
When('I add a frame from the palette', async function (this: AppWorld) {
  if (!(await this.page.locator('[data-fftool="frame"]').isVisible())) await this.page.click('#palOpen, [aria-label="Open the palette"]');
  await this.page.click('[data-fftool="frame"]'); await this.settle();
});
When('I draw a box across the whole diagram with Shift held', async function (this: AppWorld) {
  const b = (await this.page.locator('#seqLayer').boundingBox())!;
  await this.page.keyboard.down('Shift');
  await mouseDrag(this, { x: b.x - 30, y: b.y - 30 }, { x: b.x + b.width + 30, y: b.y + b.height + 30 });
  await this.page.keyboard.up('Shift');
});
When('I tap the message {string}', async function (this: AppWorld, label: string) {
  await this.page.waitForTimeout(600);
  const b = await lineOf(this, label); await this.page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await this.settle();
});

Then('the sequence is drawn on the canvas screen', async function (this: AppWorld) {
  await this.page.waitForSelector('#ffSvg #seqLayer');
  assert.equal(await this.page.locator('#ffSvg [data-head]').count(), 3);
  assert.equal(await this.page.locator('#ffSvg .sq-msg').count(), 3);
});
Then("the saved sequence's messages are {string}", async function (this: AppWorld, list: string) {
  const d = await saved(this);
  assert.equal(d.rows.flatMap(r => (r.t === 'msg' ? [r.label || `(${r.from} > ${r.to})`] : [])).join(', '), list);
});
Then("the saved sequence's lifelines are {string}", async function (this: AppWorld, list: string) {
  assert.equal((await saved(this)).participants.map(p => p.id).join(', '), list);
});
Then('the saved canvas has {int} {string}', async function (this: AppWorld, n: number, definition: string) {
  assert.equal(((await this.stored()).model.shapes as { definition: string }[]).filter(s => s.definition === definition).length, n);
});
Then("the panel shows the shape's label field", async function (this: AppWorld) { await this.page.waitForSelector('#inspector [data-ff="delete"]'); });
Then('the frame is drawn before the sequence', async function (this: AppWorld) {
  const order = await this.page.evaluate(() => { const all = [...document.querySelectorAll('#ffWorld > *')]; return { frame: all.findIndex(e => e.matches('[data-shape]')), layer: all.findIndex(e => e.id === 'seqLayer') }; });
  assert.ok(order.frame >= 0 && order.frame < order.layer, JSON.stringify(order));
});
Then('the message {string} is selected', async function (this: AppWorld, label: string) {
  await this.page.waitForFunction(() => !!document.querySelector('.sq-msg.on'), null, { timeout: 3000 });
  assert.equal(await message(this, label).evaluate(e => e.classList.contains('on')), true);
});
