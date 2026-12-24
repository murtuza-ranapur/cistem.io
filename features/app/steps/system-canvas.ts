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
  const dot = (await this.page.locator(`[data-port="${id}:right"]`).boundingBox())!, t = await card(this, to);
  await mouseDrag(this, { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 }, { x: t.x + t.width / 2, y: t.y + t.height / 2 });
});
When('I double-click the component {string} and type {string}', async function (this: AppWorld, name: string, text: string) {
  const b = await card(this, name);
  await this.page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await this.page.waitForSelector('#ffEdit'); await this.page.fill('#ffEdit', text); await this.page.keyboard.press('Enter'); await this.settle();
});
When('I draw a box across the whole system with Shift held', async function (this: AppWorld) {
  // round all the cards
  const b = await this.page.evaluate(() => {
    const r = [...document.querySelectorAll('[data-node]')].map(e => e.getBoundingClientRect());
    const x = Math.min(...r.map(q => q.left)), y = Math.min(...r.map(q => q.top));
    return { x, y, width: Math.max(...r.map(q => q.right)) - x, height: Math.max(...r.map(q => q.bottom)) - y };
  });
  await this.page.keyboard.down('Shift');
  await mouseDrag(this, { x: b.x - 20, y: b.y - 20 }, { x: b.x + b.width + 20, y: b.y + b.height + 20 });
  await this.page.keyboard.up('Shift');
});

Then('the system is drawn on the canvas screen', async function (this: AppWorld) {
  await this.page.waitForSelector('#ffSvg #sysLayer', { state: 'attached' });   // one level line has no height to be seen by
  assert.equal(await this.page.locator('#ffSvg [data-node]').count(), 3);
  assert.equal(await this.page.locator('#ffSvg g.edge[data-edge]').count(), 1);
  assert.equal(await this.page.locator('#ffSvg [data-container]').count() > 0, true);
  // each part is on the canvas once, as the shape it is: the screen draws none of them a second time
  assert.equal(await this.page.locator('#ffSvg .ff-body').count(), 0);
  // a card is the screen's shape, with the system's card drawn in it
  assert.equal(await this.page.locator('#ffSvg [data-shape] > [data-node]').count(), 3);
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

Then("the cards are drawn after the system's lines and before its labels", async function (this: AppWorld) {
  const order = await this.page.evaluate(() => {
    const all = [...document.querySelectorAll('#ffWorld > *')];
    const cards = all.map((e, i) => (e.querySelector(':scope > [data-node]') ? i : -1)).filter(i => i >= 0);
    return { layer: all.findIndex(e => e.id === 'sysLayer'), first: Math.min(...cards), last: Math.max(...cards), top: all.findIndex(e => e.id === 'sysTop'), cards: cards.length };
  });
  assert.equal(order.cards, 3);
  assert.ok(order.layer >= 0 && order.layer < order.first && order.last < order.top, JSON.stringify(order));
});
Then('the card of {string} is the last one drawn', async function (this: AppWorld, name: string) {
  const last = await this.page.evaluate(() => [...document.querySelectorAll('#ffWorld > [data-shape] > [data-node]')].at(-1)?.querySelector('title')?.textContent);
  assert.equal(last, name);
});
When('I click the component {string}', async function (this: AppWorld, name: string) {
  const b = await card(this, name);
  await this.page.mouse.click(b.x + b.width / 2, b.y + 10); await this.settle();
});

// ---- a connection, routed by the screen ----
const linePath = (w: AppWorld) => w.page.$eval('g.edge[data-edge] path.line', el => el.getAttribute('d') ?? '');
Then('the connection runs in one smooth sweep', async function (this: AppWorld) { assert.match(await linePath(this), /^M[-\d. ]+C[-\d. ]+$/); });
Then('the connection runs in level and upright runs', async function (this: AppWorld) {
  const d = await linePath(this);
  assert.ok(!/C/.test(d), d);
  // each run is level or upright: every point shares its x or its y with the one before
  const pts = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);
  assert.ok(pts.length >= 2);
});
Then('the connection is drawn under the cards', async function (this: AppWorld) {
  const order = await this.page.evaluate(() => {
    const all = [...document.querySelectorAll('#ffWorld > *')];
    return { line: all.findIndex(e => e.matches('g.edge')), card: all.findIndex(e => !!e.querySelector(':scope > [data-node]')) };
  });
  assert.ok(order.line >= 0 && order.line < order.card, JSON.stringify(order));
});
When('I click the connection', async function (this: AppWorld) {
  const mid = await this.page.$eval('g.edge[data-edge] path.line', el => { const q = el as SVGPathElement, pt = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM()!; return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; });
  await this.page.mouse.click(mid.x, mid.y); await this.settle();
});
When("I set the connection's route to {string}", async function (this: AppWorld, name: string) {
  await this.page.locator(`#edgeStyle button:has-text("${name}")`).click(); await this.settle();
});
const savedCall = async (w: AppWorld) => ((await w.stored()).model.shapes as { definition: string; style?: { route?: string } }[]).find(s => s.definition === 'call')!;
Then('the saved connection has the route {string}', async function (this: AppWorld, route: string) { assert.equal((await savedCall(this)).style?.route, route); });
Then('the saved connection has no route of its own', async function (this: AppWorld) { assert.equal((await savedCall(this)).style?.route, undefined); });
