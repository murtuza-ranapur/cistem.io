import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { toDoc } from '../../../src/kinds/system/convert';
import type { AppWorld } from './app';

type Spot = { x: number; y: number };
const idOf = async (w: AppWorld, name: string) => toDoc((await w.stored()).model).nodes.find(n => n.name === name)!.id;
const card = async (w: AppWorld, name: string) => (await w.page.locator(`[data-node="${await idOf(w, name)}"] rect.body`).boundingBox())!;

async function mouseDrag(w: AppWorld, from: Spot, to: Spot) {
  await w.page.mouse.move(from.x, from.y); await w.page.mouse.down();
  await w.page.mouse.move(from.x + 3, from.y + 3); await w.page.mouse.move(to.x, to.y, { steps: 12 });
  await w.page.mouse.up(); await w.settle();
}

When('I drag from the right dot of {string} to {string}', async function (this: AppWorld, from: string, to: string) {
  const id = await idOf(this, from);
  // the dots show on a component the pointer is over
  const b = await card(this, from); await this.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  const dot = (await this.page.locator(`[data-node="${id}"] [data-handle="e"]`).boundingBox())!, t = await card(this, to);
  await mouseDrag(this, { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 }, { x: t.x + t.width / 2, y: t.y + t.height / 2 });
});
When('I double-click the component {string} and type {string}', async function (this: AppWorld, name: string, text: string) {
  const b = await card(this, name);
  await this.page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await this.page.waitForSelector('#renameBox'); await this.page.fill('#renameBox', text); await this.page.keyboard.press('Enter'); await this.settle();
});
When('I draw a box across the whole system with Shift held', async function (this: AppWorld) {
  const b = (await this.page.locator('#sysLayer #nodes').boundingBox())!;
  await this.page.keyboard.down('Shift');
  await mouseDrag(this, { x: b.x - 20, y: b.y - 20 }, { x: b.x + b.width + 20, y: b.y + b.height + 20 });
  await this.page.keyboard.up('Shift');
});

Then('the system is drawn on the canvas screen', async function (this: AppWorld) {
  await this.page.waitForSelector('#ffSvg #sysLayer');
  assert.equal(await this.page.locator('#ffSvg [data-node]').count(), 3);
  assert.equal(await this.page.locator('#ffSvg #edges [data-edge]').count(), 1);
  assert.equal(await this.page.locator('#ffSvg [data-container]').count() > 0, true);
  // each part is on the canvas once, as the shape it is: the screen draws none of them a second time
  assert.equal(await this.page.locator('#ffSvg .ff-body').count(), 0);
  assert.equal(await this.page.locator('#ffSvg [data-node][data-shape]').count(), 3);
});
Then('the frame is drawn before the system', async function (this: AppWorld) {
  const order = await this.page.evaluate(() => { const all = [...document.querySelectorAll('#ffWorld > *')]; return { frame: all.findIndex(e => e.matches('[data-shape]')), layer: all.findIndex(e => e.id === 'sysLayer') }; });
  assert.ok(order.frame >= 0 && order.frame < order.layer, JSON.stringify(order));
});

async function fingerDrag(w: AppWorld, from: Spot, to: Spot) {
  const cdp = await w.page.context().newCDPSession(w.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, ...from }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 0, x: from.x + (to.x - from.x) * i / 10, y: from.y + (to.y - from.y) * i / 10 }] }); await w.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach(); await w.page.waitForTimeout(500);
}
When('I drag my finger from the component {string} by {int}, {int}', async function (this: AppWorld, name: string, dx: number, dy: number) {
  const b = await card(this, name), from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await fingerDrag(this, from, { x: from.x + dx, y: from.y + dy }); await this.settle();
});
Then('the component {string} is selected', async function (this: AppWorld, name: string) {
  assert.equal(await this.page.locator(`[data-node="${await idOf(this, name)}"]`).evaluate(e => e.classList.contains('sel')), true);
});
Then('the component {string} has moved', async function (this: AppWorld, name: string) {
  const n = toDoc((await this.stored()).model).nodes.find(x => x.name === name)!;
  assert.ok(n.x > 40, `moved right (x ${n.x})`);
});
