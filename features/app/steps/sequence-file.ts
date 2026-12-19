import { Given, Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { printSeq } from '../../../src/domain/seq';
import { toDoc } from '../../../src/kinds/sequence/convert';
import type { AppWorld } from './app';

Given('I am in the app', async function (this: AppWorld) { await this.page.goto(this.base + '/app'); await this.page.waitForSelector('#ioBtn'); });
When('I open this sequence file:', async function (this: AppWorld, text: string) {
  await this.page.click('#ioBtn'); await this.page.fill('#json', text); await this.page.click('#loadJson');
  await this.page.waitForSelector('[data-head]'); await this.settle();
});
Then('I see the lifelines {string}', async function (this: AppWorld, list: string) {
  // a head holds its name twice (a title for the tooltip, then the text) and its move handles: the title is the name
  assert.equal((await this.page.locator('[data-head]').evaluateAll(els => els.map(e => (e.querySelector('title')?.textContent ?? e.getAttribute('data-head') ?? '').trim()))).join(', '), list);
});
Then('I see the messages {string}', async function (this: AppWorld, list: string) {
  const file = await this.stored();
  assert.equal(toDoc(file.model).rows.flatMap(r => r.t === 'msg' ? [r.label] : []).join(', '), list);
  for (const label of list.split(', ')) await this.page.getByText(label, { exact: true }).first().waitFor();
});
Then('the saved sequence is a canvas of the {string} kind', async function (this: AppWorld, kind: string) {
  const file = await this.stored();
  assert.equal(file.kind, kind); assert.equal(file.model.kind, kind); assert.ok(Array.isArray(file.model.shapes)); assert.equal(file.model.rows, undefined); assert.equal(file.model.participants, undefined);
});
Then('the saved sequence reads:', async function (this: AppWorld, text: string) {
  assert.equal(printSeq(toDoc((await this.stored()).model)).trim(), text.trim());
});
Then('in the saved canvas the message {string} is inside the block {string}', async function (this: AppWorld, label: string, guard: string) {
  const shapes = (await this.stored()).model.shapes as { id: string; definition: string; label?: string; parent?: string; properties?: { guard?: string } }[];
  const message = shapes.find(s => s.definition === 'message' && s.label === label), block = shapes.find(s => s.definition === 'block' && s.properties?.guard === guard);
  assert.ok(message && block, 'both are saved as shapes');
  assert.equal(message.parent, block.id);
});
