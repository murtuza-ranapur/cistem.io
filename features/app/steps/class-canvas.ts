import { Given, Then, When } from '@cucumber/cucumber';
import { toDoc } from '../../../src/kinds/class/convert';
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

// ---------- the class screen ----------
Given('I start a class diagram', async function (this: AppWorld) {
  await this.page.goto(this.base + '/app');
  await this.page.click('#newTabBtn'); await this.page.click('[data-new="class"]'); await this.page.waitForSelector('#ffSvg'); await this.settle();
});
When('I press the key {string} and type {string}', async function (this: AppWorld, key: string, text: string) {
  await this.page.keyboard.press('Escape'); await this.page.keyboard.press(key);
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit');
  await this.page.keyboard.press('ControlOrMeta+a'); await this.page.keyboard.type(text); await this.page.keyboard.press('Enter'); await this.settle();
});
When('I press ⌘D', async function (this: AppWorld) { await this.page.keyboard.press('ControlOrMeta+d'); await this.settle(); });
When('I make the relation {string}', async function (this: AppWorld, type: string) { await this.page.click(`[data-cltype="${type}"]`); await this.settle(); });
When('I give the relation {string} at its start and {string} at its end', async function (this: AppWorld, start: string, end: string) {
  await this.page.fill('[data-clr="fromMult"]', start); await this.page.fill('[data-clr="toMult"]', end); await this.page.locator('[data-clr="toMult"]').blur(); await this.settle();
});
When('I add the field {string}', async function (this: AppWorld, text: string) { await this.page.fill('[data-cladd="f"]', text); await this.page.keyboard.press('Enter'); await this.settle(); });
When('I add the method {string}', async function (this: AppWorld, text: string) { await this.page.fill('[data-cladd="m"]', text); await this.page.keyboard.press('Enter'); await this.settle(); });

/** The saved diagram, read as the classes and relations it holds. */
const saved = async (w: AppWorld) => { const file = await w.stored(); return { file, doc: toDoc(file.model) }; };
Then('I see the class {string}', async function (this: AppWorld, name: string) { await classGroup(this, name).waitFor(); });
Then('the saved diagram has the classes {string}', async function (this: AppWorld, list: string) {
  assert.equal((await saved(this)).doc.classes.map(c => `${c.kind} ${c.name}`).join(', '), list);
});
Then('the saved diagram has the relations {string}', async function (this: AppWorld, list: string) {
  assert.equal((await saved(this)).doc.relations.map(r => [r.from, r.fromMult, r.type, r.toMult, r.to].filter(Boolean).join(' ')).join(', '), list);
});
Then('the saved diagram has no relations', async function (this: AppWorld) { assert.deepEqual((await saved(this)).doc.relations, []); });
Then('the saved diagram is a canvas of the {string} kind', async function (this: AppWorld, kind: string) {
  const { file } = await saved(this); assert.equal(file.kind, kind); assert.equal(file.model.kind, kind); assert.ok(Array.isArray(file.model.shapes)); assert.equal(file.model.classes, undefined);
});
Then('the palette offers the classes {string}', async function (this: AppWorld, list: string) {
  assert.equal(await this.page.$$eval('[data-clstool]', els => els.map(e => (e as HTMLElement).dataset.clstool).join(', ')), list);
});
Then('the relation is drawn with a(n) {string} at its end, and a {string} line', async function (this: AppWorld, mark: string, dash: string) {
  const line = this.page.locator('g.ff-line').first();
  // a hollow triangle and an open arrow are told apart by their shape: the triangle is closed
  const d = (await line.locator('[data-mark^="end:"]').getAttribute('d')) ?? '';
  assert.equal(/Z\s*$/.test(d) ? 'triangle' : 'open-arrow', mark);
  assert.equal((await line.locator('.ff-stroke').getAttribute('stroke-dasharray')) ? 'dashed' : 'solid', dash);
});

const typeOf = (w: AppWorld, member: string, owner: string) => classGroup(w, owner).locator('.cl-mem', { hasText: member }).locator('.cl-type');
Then('the type of {string} in {string} is marked as a class', async function (this: AppWorld, member: string, owner: string) {
  await this.page.waitForFunction(el => el?.classList.contains('ref'), await typeOf(this, member, owner).elementHandle(), { timeout: 3000 });
});
Then('the type of {string} in {string} is not marked as a class', async function (this: AppWorld, member: string, owner: string) {
  await this.page.waitForFunction(el => !!el && !el.classList.contains('ref'), await typeOf(this, member, owner).elementHandle(), { timeout: 3000 });
});
