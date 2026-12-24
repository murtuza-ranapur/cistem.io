import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { toDoc } from '../../../src/kinds/system/convert';
import type { AppWorld } from './app';

type Saved = { id: string; definition: string; label?: string; parent?: string; location: { x: number; y: number }; start?: { shape: string }; end?: { shape: string } };
const shapes = async (w: AppWorld) => (await w.stored()).model.shapes as Saved[];
const named = (all: Saved[], label: string) => { const s = all.find(s => s.label === label); assert.ok(s, `nothing saved called "${label}"`); return s; };
/** The saved canvas, read as the components and connections it holds. */
const system = async (w: AppWorld) => toDoc((await w.stored()).model);

When('I open this system file:', async function (this: AppWorld, text: string) {
  await this.openIo(); await this.page.fill('#json', text); await this.page.click('#loadJson');
  await this.page.waitForSelector('[data-node="n3"]'); await this.page.waitForTimeout(700);   // the view glides to fit what was opened
});
When('I drag the component {string} by {int}, {int}', async function (this: AppWorld, name: string, dx: number, dy: number) {
  const id = (await system(this)).nodes.find(n => n.name === name)!.id;
  // how far a pixel of the mouse is on the canvas: the zoom of the group the components are drawn in
  const k = await this.page.evaluate(() => Number(/scale\(([\d.]+)\)/.exec(document.querySelector('#sysLayer')?.closest('[transform*="scale"]')?.getAttribute('transform') ?? '')?.[1] ?? 1));
  const b = (await this.page.locator(`[data-node="${id}"] rect.body`).boundingBox())!, x = b.x + b.width / 2, y = b.y + 12;
  await this.page.mouse.move(x, y); await this.page.mouse.down();
  await this.page.mouse.move(x + 6, y + 6); await this.page.mouse.move(x + dx * k, y + dy * k, { steps: 10 });
  await this.page.mouse.up(); await this.settle();
});

Then('I see the components {string}', async function (this: AppWorld, list: string) {
  for (const name of list.split(', ')) await this.page.locator('g.node', { hasText: name }).first().waitFor();
});
Then('the saved system is a canvas of the {string} kind', async function (this: AppWorld, kind: string) {
  const file = await this.stored();
  assert.equal(file.kind, kind); assert.equal(file.model.kind, kind); assert.ok(Array.isArray(file.model.shapes));
  assert.equal(file.model.nodes, undefined); assert.equal(file.layout.positions, undefined);
});
Then('in the saved canvas {string} is a(n) {string} inside {string}, at {int}, {int}', async function (this: AppWorld, name: string, definition: string, around: string, x: number, y: number) {
  const all = await shapes(this), s = named(all, name);
  assert.equal(s.definition, definition); assert.equal(s.parent, named(all, around).id); assert.deepEqual(s.location, { x, y });
});
Then('in the saved canvas the connection {string} runs from {string} to {string}', async function (this: AppWorld, label: string, from: string, to: string) {
  const all = await shapes(this), line = named(all, label);
  assert.equal(line.definition, 'call'); assert.deepEqual([line.start?.shape, line.end?.shape], [named(all, from).id, named(all, to).id]);
});
Then('the saved system has the components {string}', async function (this: AppWorld, list: string) {
  assert.equal((await system(this)).nodes.map(n => `${n.kind} ${n.name}`).join(', '), list);
});
Then('the saved system has the connections {string}', async function (this: AppWorld, list: string) {
  const d = await system(this), name = (id: string) => d.nodes.find(n => n.id === id)?.name;
  assert.equal(d.edges.map(e => `${name(e.from)} > ${name(e.to)} x${e.calls}`).join(', '), list);
});
Then('the saved system has {string} at {int}, {int}', async function (this: AppWorld, name: string, x: number, y: number) {
  const n = (await system(this)).nodes.find(n => n.name === name)!; assert.deepEqual({ x: n.x, y: n.y }, { x, y });
});
Then('the saved canvas says nothing of {string}', async function (this: AppWorld, words: string) {
  const text = JSON.stringify((await this.stored()).model);
  for (const word of words.split(',').map(w => w.trim())) assert.ok(!text.includes(`"${word}"`), `the saved canvas has "${word}"`);
});
