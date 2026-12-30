/** Steps for lines in the free-form app. Shapes are found by their label; a line by what it is attached to. */
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

const idOf = async (w: AppWorld, label: string) => {
  const id = await w.shape(label).first().getAttribute('data-shape'); assert.ok(id, `no shape labelled "${label}"`); return id;
};
const centreOf = async (w: AppWorld, label: string) => { const b = await w.box(label); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const lines = async (w: AppWorld): Promise<any[]> => { return (await w.stored()).model.shapes.filter((s: any) => 'bends' in s); };
/** The only line in the diagram. */
const theLine = async (w: AppWorld) => { const all = await lines(w); assert.equal(all.length, 1, `expected one line, found ${all.length}`); return all[0]; };
/** A point on the canvas, on screen, `dx`/`dy` from the middle of the shape labelled `label`. */
const near = async (w: AppWorld, label: string, dx: number, dy: number) => { const c = await centreOf(w, label); return { x: c.x + dx, y: c.y + dy }; };

/** Where a line is drawn on screen: halfway along it, and its two ends. */
async function onScreen(w: AppWorld) {
  return w.page.evaluate(() => {
    const el = document.querySelector('.ff-line .ff-hit') as SVGPolylineElement, m = el.getScreenCTM()!, len = el.getTotalLength();
    const at = (d: number) => { const p = el.getPointAtLength(d); return { x: p.x * m.a + m.e, y: p.y * m.d + m.f }; };
    return { mid: at(len / 2), start: at(0), end: at(len) };
  });
}

Given('a free-form diagram with {string} at {int}, {int}, {string} at {int}, {int} and {string} at {int}, {int}',
  async function (this: AppWorld, a: string, ax: number, ay: number, b: string, bx: number, by: number, c: string, cx: number, cy: number) {
    const shape = (id: string, label: string, x: number, y: number) => ({ id, definition: 'rectangle', location: { x, y }, size: { width: 120, height: 60 }, label });
    const file = { version: 4, kind: 'freeform', meta: { title: 'Lines' }, layout: {},
      model: { formatVersion: 1, id: 'c', shapes: [shape('a', a, ax, ay), shape('b', b, bx, by), shape('c', c, cx, cy)] } };
    await this.page.goto(this.base + '/app');
    await this.page.click('#ioBtn'); await this.page.fill('#json', JSON.stringify(file)); await this.page.click('#loadJson');
    // zoomed out a little, so the panel that opens on selecting something never covers a shape
    await this.page.waitForSelector('#ffSvg'); await this.page.click('#zfit'); await this.steadyView();
    for (let i = 0; i < 3; i++) await this.page.click('#zout');
    await this.steadyView();
  });

async function dragFromDot(w: AppWorld, side: string, from: string, to: { x: number; y: number }) {
  const c = await centreOf(w, from); await w.page.mouse.move(c.x, c.y); await w.page.waitForTimeout(60);   // hovering shows the dots
  const dot = await w.page.locator(`[data-port="${await idOf(w, from)}:${side}"]`).boundingBox(); assert.ok(dot, `no ${side} dot on "${from}"`);
  await w.page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2); await w.page.mouse.down();
  await w.page.mouse.move(to.x, to.y, { steps: 10 }); await w.page.mouse.up(); await w.settle();
}
When('I draw a line from the {word} of {string} to {string}', async function (this: AppWorld, side: string, from: string, to: string) { await dragFromDot(this, side, from, await centreOf(this, to)); });
When('I draw a line from the {word} of {string} to empty canvas below it', async function (this: AppWorld, side: string, from: string) { await dragFromDot(this, side, from, await near(this, from, 0, 160)); });
When('I add a line from the palette', async function (this: AppWorld) { await this.page.click('[data-fftool="arrow"]'); await this.settle(); });
When('I click empty canvas', async function (this: AppWorld) {
  // low down and right of the middle: clear of the palette on the left and of the zoom buttons in the corner
  const b = (await this.page.locator('#ffSvg').boundingBox())!; await this.page.mouse.click(b.x + b.width - 320, b.y + b.height - 40); await this.settle();
});

When('I select the line', async function (this: AppWorld) { const { mid } = await onScreen(this); await this.page.mouse.click(mid.x, mid.y); await this.settle(); });
When('I double-click the line and type {string}', async function (this: AppWorld, text: string) {
  const { mid } = await onScreen(this); await this.page.mouse.dblclick(mid.x, mid.y);
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); /* it takes focus just after it appears */ await this.page.keyboard.type(text); await this.page.keyboard.press('Enter'); await this.settle();
});
async function dragHandle(w: AppWorld, selector: string, to: { x: number; y: number }) {
  const h = await w.page.locator(selector).boundingBox(); assert.ok(h, `no handle ${selector}`);
  await w.page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await w.page.mouse.down();
  await w.page.mouse.move(to.x, to.y, { steps: 8 }); await w.page.mouse.up(); await w.settle();
}
When('I drag the middle of the line up by {int}', async function (this: AppWorld, dy: number) {
  const h = (await this.page.locator('[data-bend-add="0"]').boundingBox())!; await dragHandle(this, '[data-bend-add="0"]', { x: h.x + h.width / 2, y: h.y + h.height / 2 - dy });
});
When('I drag the end of the line onto {string}', async function (this: AppWorld, label: string) { await dragHandle(this, '[data-end="end"]', await centreOf(this, label)); });
When('I drag the end of the line to empty canvas below {string}', async function (this: AppWorld, label: string) { await dragHandle(this, '[data-end="end"]', await near(this, label, 0, 160)); });
When('I double-click the bend', async function (this: AppWorld) { const h = (await this.page.locator('[data-bend="0"]').boundingBox())!; await this.page.mouse.dblclick(h.x + h.width / 2, h.y + h.height / 2); await this.settle(); });
When('I choose {string} for the line', async function (this: AppWorld, button: string) { await this.page.getByRole('button', { name: button, exact: true }).click(); await this.settle(); });

Then('{string} and {string} are joined by a line', async function (this: AppWorld, a: string, b: string) {
  const [ia, ib] = [await idOf(this, a), await idOf(this, b)];
  assert.ok((await lines(this)).some(l => l.start?.shape === ia && l.end?.shape === ib), `no line from "${a}" to "${b}"`);
});
Then('there are no lines', async function (this: AppWorld) { assert.equal((await lines(this)).length, 0); });
Then('there is/are {int} line(s)', async function (this: AppWorld, n: number) { assert.equal((await lines(this)).length, n); });
Then('the line starts at {string} and ends loose', async function (this: AppWorld, label: string) {
  const l = await theLine(this); assert.equal(l.start?.shape, await idOf(this, label)); assert.equal(l.end, undefined); assert.ok(l.endLocation);
});
Then('the line ends loose', async function (this: AppWorld) { const l = await theLine(this); assert.equal(l.end, undefined); assert.ok(l.endLocation); });
Then('the line ends at {string}', async function (this: AppWorld, label: string) { assert.equal((await theLine(this)).end?.shape, await idOf(this, label)); });
Then('the line is attached to nothing', async function (this: AppWorld) { const l = await theLine(this); assert.ok(!l.start && !l.end && l.startLocation && l.endLocation); });
/** The side of a shape's box that a point on screen is on. */
const sideOf = (p: { x: number; y: number }, b: { x: number; y: number; width: number; height: number }) => {
  const d = { left: Math.abs(p.x - b.x), right: Math.abs(p.x - (b.x + b.width)), top: Math.abs(p.y - b.y), bottom: Math.abs(p.y - (b.y + b.height)) };
  return (Object.keys(d) as (keyof typeof d)[]).reduce((best, k) => d[k] < d[best] ? k : best);
};
/**
 * Which side of a shape one end of the line is on, as drawn. Asked again for up to two seconds, since the line is
 * redrawn a moment after the shape it follows: a slow machine can be asked before it has caught up.
 */
async function drawnSide(w: AppWorld, which: 'start' | 'end', label: string, expected: string): Promise<string> {
  let side = '';
  for (let tries = 0; tries < 20; tries++) {
    side = sideOf((await onScreen(w))[which], await w.box(label));
    if (side === expected) break;
    await w.page.waitForTimeout(100);
  }
  return side;
}
Then('the line enters {string} from the {word}', async function (this: AppWorld, label: string, side: string) {
  const l = await theLine(this); assert.equal(l.end?.shape, await idOf(this, label));
  assert.equal(await drawnSide(this, 'end', label, side), side);
});
Then('the line leaves {string} from the {word}', async function (this: AppWorld, label: string, side: string) {
  const l = await theLine(this); assert.equal(l.start?.shape, await idOf(this, label));
  assert.equal(await drawnSide(this, 'start', label, side), side);
});
Then('the line has {int} bend(s)', async function (this: AppWorld, n: number) { assert.equal((await theLine(this)).bends.length, n); });
Then('I see the line labelled {string}', async function (this: AppWorld, text: string) { assert.deepEqual(await this.page.locator('.ff-line-label').allTextContents(), [text]); });
Then('the line is drawn up to {string}', async function (this: AppWorld, label: string) {
  const { end } = await onScreen(this), b = await this.box(label);
  assert.ok(end.x >= b.x - 2 && end.x <= b.x + b.width + 2 && end.y >= b.y - 2 && end.y <= b.y + b.height + 2, `the line ends at ${end.x}, ${end.y}, not on "${label}"`);
});
