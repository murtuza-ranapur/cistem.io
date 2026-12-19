/** Steps that work the app with fingers: taps, drags, long presses and two-finger moves, sent as real touch events. */
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

type Spot = { x: number; y: number };
const centre = async (w: AppWorld, label: string): Promise<Spot> => { const b = await w.box(label); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
/** A spot on the canvas with nothing on it: low on the left, clear of the diagram and above everything that floats at the bottom. */
const empty = async (w: AppWorld): Promise<Spot> => { const b = (await w.page.locator('#ffSvg').boundingBox())!; return { x: b.x + 30, y: b.y + b.height - 190 }; };
const view = (w: AppWorld) => w.page.$eval('#ffWorld', e => e.getAttribute('transform') ?? '');
const zoom = async (w: AppWorld) => Number(/scale\(([\d.]+)\)/.exec(await view(w))?.[1]);
const stored = async (w: AppWorld, label: string) => { const s = (await w.stored()).model.shapes.find((x: any) => x.label === label); assert.ok(s, `no shape "${label}" saved`); return s; };

/** What is remembered before a gesture, to compare with afterwards. */
const before = new WeakMap<AppWorld, { view: string; zoom: number; shapes: Record<string, string>; widths: Record<string, number> }>();
async function remember(w: AppWorld) {
  const shapes: Record<string, string> = {}, widths: Record<string, number> = {};
  for (const s of (await w.stored()).model.shapes) if (s.label) { shapes[s.label] = JSON.stringify(s.location); widths[s.label] = s.size.width; }
  before.set(w, { view: await view(w), zoom: await zoom(w), shapes, widths });
}

/** Fingers on the glass. Each path is one finger; they move together, and may rest before moving (a long press). */
async function fingers(w: AppWorld, paths: { from: Spot; to: Spot }[], holdMs = 0) {
  await remember(w);
  const cdp = await w.page.context().newCDPSession(w.page);
  const at = (t: number) => paths.map((p, id) => ({ id, x: p.from.x + (p.to.x - p.from.x) * t, y: p.from.y + (p.to.y - p.from.y) * t }));
  // fingers come down one after another, as they do
  for (let n = 1; n <= paths.length; n++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0).slice(0, n) });
  if (holdMs) await w.page.waitForTimeout(holdMs);
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 10) }); await w.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // the browser swallows a tap that comes straight after a flick (it takes it as "stop scrolling"): let the flick finish
  await cdp.detach(); await w.page.waitForTimeout(600);
}
const by = (from: Spot, dx: number, dy: number) => ({ from, to: { x: from.x + dx, y: from.y + dy } });
/** Longer than the app waits before a press is a long press. */
const HOLD = 600;

When('I tap empty canvas', async function (this: AppWorld) { const p = await empty(this); await this.page.touchscreen.tap(p.x, p.y); await this.settle(); });
When('I press {string} and my finger slips {int} pixels', async function (this: AppWorld, label: string, px: number) { await fingers(this, [by(await centre(this, label), px, 0)]); });
When('I drag my finger from {string} by {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number) { await fingers(this, [by(await centre(this, label), dx, dy)]); });
When('I drag my finger from empty canvas by {int}, {int}', async function (this: AppWorld, dx: number, dy: number) { await fingers(this, [by(await empty(this), dx, -dy)]); });
When('I press and hold {string}, then drag by {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number) { await fingers(this, [by(await centre(this, label), dx, dy)], HOLD); });
When('I press and hold empty canvas, then drag across {string} and {string}', async function (this: AppWorld, a: string, b: string) {
  const A = await this.box(a), B = await this.box(b);
  const from = { x: Math.min(A.x, B.x) - 20, y: Math.min(A.y, B.y) - 20 }, to = { x: Math.max(A.x + A.width, B.x + B.width) + 20, y: Math.max(A.y + A.height, B.y + B.height) + 20 };
  await fingers(this, [{ from, to }], HOLD);
});
When('I drag two fingers from {string} by {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number) {
  const c = await centre(this, label);
  await fingers(this, [by(c, dx, dy), by({ x: c.x + 70, y: c.y + 40 }, dx, dy)]);
});
When('I spread two fingers apart', async function (this: AppWorld) {
  const b = (await this.page.locator('#ffSvg').boundingBox())!, c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await fingers(this, [by({ x: c.x - 30, y: c.y }, -70, 0), by({ x: c.x + 30, y: c.y }, 70, 0)]);
});
When('I drag my finger from {int} pixels outside the bottom right corner of {string} by {int}, {int}', async function (this: AppWorld, out: number, label: string, dx: number, dy: number) {
  const b = await this.box(label);
  await fingers(this, [by({ x: b.x + b.width + out, y: b.y + b.height + out }, dx, dy)]);
});

// For a step that is not a gesture (a menu item): what it is compared with is the view as it is now.
When('I note where the view is', async function (this: AppWorld) { await remember(this); });

Then('the view has moved', async function (this: AppWorld) { assert.notEqual(await view(this), before.get(this)!.view); });
Then('the view has not moved', async function (this: AppWorld) { assert.equal(await view(this), before.get(this)!.view); });
Then('the view is zoomed in', async function (this: AppWorld) { const now = await zoom(this), was = before.get(this)!.zoom; assert.ok(now > was * 1.5, `zoom went from ${was} to ${now}`); });
Then('{string} has moved', async function (this: AppWorld, label: string) { assert.notEqual(JSON.stringify((await stored(this, label)).location), before.get(this)!.shapes[label]); });
Then('{string} has not moved', async function (this: AppWorld, label: string) { assert.equal(JSON.stringify((await stored(this, label)).location), before.get(this)!.shapes[label]); });
Then('{string} is wider than it was', async function (this: AppWorld, label: string) {
  const now = (await stored(this, label)).size.width, was = before.get(this)!.widths[label]; assert.ok(now > was, `"${label}" was ${was} wide and is ${now}`);
});
