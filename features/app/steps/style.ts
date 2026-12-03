/** Steps for styling in the free-form app. */
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

const HUE: Record<string, number> = { blue: 212, violet: 262, teal: 176, green: 140, amber: 42, orange: 24, red: 356, pink: 326, slate: 215 };
const stored = async (w: AppWorld, label: string) => {
  const s = (await w.stored()).model.shapes.find((x: any) => x.label === label); assert.ok(s, `no shape labelled "${label}" saved`); return s;
};

Given('a free-form diagram with {string} and {string} joined by a line {string}', async function (this: AppWorld, a: string, b: string, line: string) {
  const box = (id: string, label: string, x: number) => ({ id, definition: 'rectangle', location: { x, y: 0 }, size: { width: 120, height: 60 }, label });
  const file = { version: 4, kind: 'freeform', meta: { title: 'Style' }, layout: {}, model: { formatVersion: 1, id: 'c', shapes: [
    box('a', a, 0), box('b', b, 320),
    { id: 'l', definition: 'arrow', location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, label: line, bends: [],
      start: { shape: 'a', surface: 'right', position: 0.5 }, end: { shape: 'b', surface: 'left', position: 0.5 } }] } };
  await this.page.goto(this.base + '/app');
  await this.page.click('#ioBtn'); await this.page.fill('#json', JSON.stringify(file)); await this.page.click('#loadJson');
  await this.page.waitForSelector('#ffSvg'); await this.page.click('#zfit'); await this.steadyView();
  for (let i = 0; i < 3; i++) await this.page.click('#zout');
  await this.steadyView();
});

/** A point a third of the way along a line, away from its label. */
const onLine = async (w: AppWorld, label: string) => {
  const hit = w.page.locator(`[data-shape]:has(.ff-line-label tspan:text-is("${label}")) .ff-hit`);
  return hit.evaluate((el: SVGGeometryElement) => {
    const p = el.getPointAtLength(el.getTotalLength() / 3), m = el.getScreenCTM()!;
    return { x: p.x * m.a + m.e, y: p.y * m.d + m.f };
  });
};
When('I click the line {string}', async function (this: AppWorld, label: string) { const p = await onLine(this, label); await this.page.mouse.click(p.x, p.y); await this.settle(); });
When('I shift-click the line {string}', async function (this: AppWorld, label: string) {
  const p = await onLine(this, label);
  await this.page.keyboard.down('Shift'); await this.page.mouse.click(p.x, p.y); await this.page.keyboard.up('Shift'); await this.settle();
});
When('I open the details panel with nothing selected', async function (this: AppWorld) {
  await this.page.keyboard.press('Escape'); await this.settle();
  if (!(await this.page.locator('.ff-canvas-style').count())) await this.page.click('#panelBtn');
  await this.page.waitForSelector('.ff-canvas-style');
});
/** Click the choice; if it is inside a pop-over that isn't open, open the pop-over that holds it first. */
When('I choose {string} for {string}', async function (this: AppWorld, value: string, field: string) {
  const choice = this.page.locator(`[data-style="${field}"][data-value="${value}"]`).first();
  if (!(await choice.isVisible())) { await this.page.locator(`[data-opens~="${field}"]`).first().click(); await this.settle(); }
  await choice.click(); await this.settle();
});
When('I go back to the canvas defaults from the toolbar', async function (this: AppWorld) {
  await this.page.click('[data-opens~="reset"]'); await this.page.click('[data-action="reset-style"]'); await this.settle();
});
When('I swap the ends from the toolbar', async function (this: AppWorld) { await this.page.click('[data-action="swap-ends"]'); await this.settle(); });
When('I reset the {string} row of the canvas style', async function (this: AppWorld, row: string) {
  await this.page.click(`[data-style-row="${row}"] .ffc-reset`); await this.settle();
});
Then('the style toolbar is showing', async function (this: AppWorld) { await this.page.waitForSelector('.ff-stylebar', { state: 'visible' }); });
Then('the style toolbar is not showing', async function (this: AppWorld) { assert.equal(await this.page.locator('.ff-stylebar').count(), 0); });
Then('the canvas stores no style', async function (this: AppWorld) { assert.equal((await this.stored()).model.style, undefined); });

Then('{string} stores the style {string} {string}', async function (this: AppWorld, label: string, field: string, value: string) {
  assert.equal(String((await stored(this, label)).style?.[field]), value);
});
Then('{string} stores no style', async function (this: AppWorld, label: string) { assert.equal((await stored(this, label)).style, undefined); });
Then('the canvas stores the style {string} {string}', async function (this: AppWorld, field: string, value: string) {
  assert.equal(String((await this.stored()).model.style?.[field]), value);
});
Then('{string} is filled with a {word}', async function (this: AppWorld, label: string, colour: string) {
  const fill = await this.shape(label).locator('.ff-body').getAttribute('fill');
  assert.ok(fill?.startsWith(`hsl(${HUE[colour]} `), `filled with ${fill}`);
});
Then('the border of {string} is dashed', async function (this: AppWorld, label: string) {
  assert.ok(await this.shape(label).locator('.ff-body').getAttribute('stroke-dasharray'), 'not dashed');
});
Then('the label of {string} is bold', async function (this: AppWorld, label: string) {
  assert.equal(await this.shape(label).locator('.ff-label').getAttribute('font-weight'), '700');
});
Then('{string} is drawn with a mark at its start and its end', async function (this: AppWorld, label: string) {
  assert.equal(await this.page.locator(`[data-shape]:has(.ff-line-label tspan:text-is("${label}")) .ff-mark`).count(), 2);
});
Then('{string} is drawn with no marks', async function (this: AppWorld, label: string) {
  assert.equal(await this.page.locator(`[data-shape]:has(.ff-line-label tspan:text-is("${label}")) .ff-mark`).count(), 0);
});
Then('the canvas is drawn on a grid', async function (this: AppWorld) { assert.equal(await this.page.locator('#ffSvg .paper-grid').count(), 1); });
Then('the canvas is drawn on plain paper', async function (this: AppWorld) { assert.equal(await this.page.locator('#ffSvg .paper').count(), 0); });
When('I pick the exact colour {string} for {string}', async function (this: AppWorld, hex: string, field: string) {
  const input = this.page.locator(`input[type="color"][data-style="${field}"]`).first();
  if (!(await input.isVisible())) { await this.page.locator(`[data-opens~="${field}"]`).first().click(); await this.settle(); }
  // what the browser's picker does when it closes: set the value, then fire "change"
  await input.evaluate((el: HTMLInputElement, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, hex);
  await this.settle();
});
Then('{string} is filled with {string}', async function (this: AppWorld, label: string, paint: string) {
  assert.equal(await this.shape(label).locator('.ff-body').getAttribute('fill'), paint);
});
Then('{string} is drawn by hand', async function (this: AppWorld, label: string) {
  const shape = this.page.locator('[data-shape]').filter({ has: this.page.locator(`.ff-label tspan:text-is("${label}"), .ff-line-label tspan:text-is("${label}")`) }).first();
  assert.ok(await shape.locator('.ff-sketch').count() > 0, `${label} is not drawn by hand`);
});
Then('{string} is drawn clean', async function (this: AppWorld, label: string) { assert.equal(await this.shape(label).locator('.ff-sketch').count(), 0); });
When('I download the picture', async function (this: AppWorld) {
  await this.page.keyboard.press('Escape');
  await this.page.click('#ioBtn'); await this.page.waitForSelector('#downloadPng');
  const [download] = await Promise.all([this.page.waitForEvent('download'), this.page.click('#downloadPng')]);
  this.picture = await download.path();
});
Then('the picture shows its labels', async function (this: AppWorld) {
  // labels are the only near-black ink in the picture: every shape, line and fill is lighter
  const data = (await Bun.file(this.picture!).bytes()).toBase64();
  const dark = await this.page.evaluate(async png => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d')!; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 80 && d[i + 1] < 80 && d[i + 2] < 80) n++;
    return n;
  }, data);
  assert.ok(dark > 200, `the picture has ${dark} pixels of text`);
});
Then('the label of {string} is drawn at {int} px', async function (this: AppWorld, label: string, px: number) {
  assert.equal(await this.shape(label).locator('.ff-label').getAttribute('font-size'), String(px));
});
When('I curve the line from the toolbar', async function (this: AppWorld) { await this.page.click('[data-action="curve"]'); await this.settle(); });
Then('{string} is drawn as a curve', async function (this: AppWorld, label: string) {
  const d = await this.page.locator(`[data-shape]:has(.ff-line-label tspan:text-is("${label}")) .ff-stroke`).getAttribute('d');
  assert.match(d ?? '', / C /);
});
Then('the label of {string} is clear of the line, {word} it', async function (this: AppWorld, label: string, side: string) {
  const line = this.page.locator(`[data-shape]:has(.ff-line-label tspan:text-is("${label}"))`);
  const text = (await line.locator('.ff-line-label').boundingBox())!, stroke = (await line.locator('.ff-stroke').boundingBox())!;
  if (side === 'above') assert.ok(text.y + text.height <= stroke.y, `the label ends at ${text.y + text.height}, the line starts at ${stroke.y}`);
  else assert.ok(text.y >= stroke.y + stroke.height, `the label starts at ${text.y}, the line ends at ${stroke.y + stroke.height}`);
});
