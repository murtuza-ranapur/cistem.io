/** Steps for selecting and grouping in the free-form app. */
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

const centreOf = async (w: AppWorld, label: string) => { const b = await w.box(label); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const storedShape = async (w: AppWorld, label: string) => (await w.stored()).model.shapes.find((s: any) => s.label === label);
/** The labels of the selected shapes, in drawing order. */
const selected = (w: AppWorld) => w.page.locator('[data-shape].on .ff-label').allTextContents();
const list = (labels: string) => labels.split(', ').sort();

When('I click {string}', async function (this: AppWorld, label: string) { const c = await centreOf(this, label); await this.page.mouse.click(c.x, c.y); await this.settle(); });
When('I ⌘-click {string}', async function (this: AppWorld, label: string) {
  const c = await centreOf(this, label);
  await this.page.keyboard.down('ControlOrMeta'); await this.page.mouse.click(c.x, c.y); await this.page.keyboard.up('ControlOrMeta'); await this.settle();
});
When('I shift-click {string}', async function (this: AppWorld, label: string) {
  const c = await centreOf(this, label);
  await this.page.keyboard.down('Shift'); await this.page.mouse.click(c.x, c.y); await this.page.keyboard.up('Shift'); await this.settle();
});
When('I press Escape', async function (this: AppWorld) { await this.page.keyboard.press('Escape'); await this.settle(); });
When('I press ⌘G', async function (this: AppWorld) { await this.page.keyboard.press('ControlOrMeta+g'); await this.settle(); });
When('I press ⇧⌘G', async function (this: AppWorld) { await this.page.keyboard.press('ControlOrMeta+Shift+g'); await this.settle(); });

/** Press on empty canvas above and left of both shapes, hold still, then drag past them. */
When('I press and hold on empty canvas, then drag a box over {string} and {string}', async function (this: AppWorld, a: string, b: string) {
  const A = await this.box(a), B = await this.box(b);
  const from = { x: Math.min(A.x, B.x) - 30, y: Math.min(A.y, B.y) - 30 }, to = { x: Math.max(A.x + A.width, B.x + B.width) + 20, y: Math.max(A.y + A.height, B.y + B.height) + 20 };
  await this.page.mouse.move(from.x, from.y); await this.page.mouse.down(); await this.page.waitForTimeout(500);
  await this.page.mouse.move(to.x, to.y, { steps: 10 }); await this.page.mouse.up(); await this.settle();
});
When('I quickly drag on empty canvas', async function (this: AppWorld) {
  const svg = (await this.page.locator('#ffSvg').boundingBox())!, at = { x: svg.x + svg.width / 2, y: svg.y + svg.height - 60 };
  this.was = { x: (await this.page.$eval('#ffWorld', e => e.getAttribute('transform'))) as any, y: 0 };
  await this.page.mouse.move(at.x, at.y); await this.page.mouse.down(); await this.page.mouse.move(at.x + 120, at.y, { steps: 6 }); await this.page.mouse.up(); await this.settle();
});

Then('the selection is {string}', async function (this: AppWorld, labels: string) { assert.deepEqual((await selected(this)).sort(), list(labels)); });
Then('nothing is selected', async function (this: AppWorld) { assert.deepEqual(await selected(this), []); });
Then('the view has panned', async function (this: AppWorld) {
  assert.notEqual(await this.page.$eval('#ffWorld', e => e.getAttribute('transform')), this.was?.x);
});
Then('{string} and {string} are in one group', async function (this: AppWorld, a: string, b: string) {
  const [x, y] = [await storedShape(this, a), await storedShape(this, b)]; assert.ok(x.groupId && x.groupId === y.groupId, 'not in one group');
});
Then('{string} is in no group', async function (this: AppWorld, label: string) { assert.equal((await storedShape(this, label)).groupId, undefined); });
Then('{string} stayed at {int}, {int}', async function (this: AppWorld, label: string, x: number, y: number) { assert.deepEqual((await storedShape(this, label)).location, { x, y }); });
Then('{string} is no longer at {int}, {int}', async function (this: AppWorld, label: string, x: number, y: number) { assert.notDeepEqual((await storedShape(this, label)).location, { x, y }); });
