/** Steps for text, labels on several lines, label position and block arrows. */
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** The shape whose label starts with `first` (a label on several lines is matched by its first line). */
const byFirst = (w: AppWorld, first: string) => w.page.locator('[data-shape]').filter({ has: w.page.locator('.ff-label tspan').filter({ hasText: new RegExp('^' + first) }) }).first();
const storedBy = async (w: AppWorld, first: string) => {
  const s = (await w.stored()).model.shapes.find((x: any) => (x.label ?? '').startsWith(first)); assert.ok(s, `no shape labelled "${first}…" saved`); return s;
};

When('I add a rectangle and label it on two lines {string} and {string}', async function (this: AppWorld, a: string, b: string) {
  await this.page.click('[data-fftool="rectangle"]');
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit');
  await this.page.keyboard.type(a); await this.page.keyboard.press('Shift+Enter'); await this.page.keyboard.type(b);
  await this.page.keyboard.press('Enter'); await this.settle();
});

Then('{string} is a {string}', async function (this: AppWorld, label: string, kind: string) { assert.equal((await storedBy(this, label)).definition, kind); });
Then('{string} has no border', async function (this: AppWorld, label: string) {
  assert.equal(await byFirst(this, label).locator('.ff-body').getAttribute('stroke'), 'none');
});
Then('{string} is stored with the label {string}', async function (this: AppWorld, first: string, label: string) {
  assert.equal((await storedBy(this, first)).label, label.replace(/\\n/g, '\n'));
});
Then('the label of {string} is drawn in {int} line(s)', async function (this: AppWorld, first: string, n: number) {
  assert.equal(await byFirst(this, first).locator('.ff-label tspan').count(), n);
});
Then('the label of {string} is drawn in more than {int} line(s)', async function (this: AppWorld, first: string, n: number) {
  assert.ok(await byFirst(this, first).locator('.ff-label tspan').count() > n);
});
Then('the label of {string} is drawn below its shape', async function (this: AppWorld, first: string) {
  const shape = byFirst(this, first), body = (await shape.locator('.ff-body').boundingBox())!, label = (await shape.locator('.ff-label').boundingBox())!;
  assert.ok(label.y >= body.y + body.height - 1, `label at ${label.y}, shape ends at ${body.y + body.height}`);
});
Then('{string} is taller than {string}', async function (this: AppWorld, a: string, b: string) {
  const ha = (await byFirst(this, a).locator('.ff-body').boundingBox())!.height, hb = (await byFirst(this, b).locator('.ff-body').boundingBox())!.height;
  assert.ok(ha > hb, `${ha} is not taller than ${hb}`);
});
