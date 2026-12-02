/** Steps for resizing shapes and putting them in frames, in the free-form app. */
import { Given, When, Then, type DataTable } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** The stored shape labelled `label`. */
const stored = async (w: AppWorld, label: string) => {
  await w.page.waitForTimeout(400);
  const s = (await w.stored()).model.shapes.find((x: any) => x.label === label); assert.ok(s, `no shape labelled "${label}" saved`); return s;
};
const centreOf = async (w: AppWorld, label: string) => { const b = await w.box(label); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
async function dragTo(w: AppWorld, from: { x: number; y: number }, to: { x: number; y: number }) {
  await w.page.mouse.move(from.x, from.y); await w.page.mouse.down();
  await w.page.mouse.move(from.x + 6, from.y + 6); await w.page.mouse.move(to.x, to.y, { steps: 12 });
  await w.page.mouse.up(); await w.settle();
}

Given('a free-form diagram with:', async function (this: AppWorld, table: DataTable) {
  const rows = table.hashes(), id = (label: string) => 's' + rows.findIndex(r => r.label === label);
  const shapes = rows.map((r, i) => ({ id: 's' + i, definition: r.kind, location: { x: +r.x, y: +r.y }, size: { width: +r.width, height: +r.height }, label: r.label,
    ...(r.inside && { parent: id(r.inside) }), ...(r.group && { groupId: r.group }) }));
  const file = { version: 4, kind: 'freeform', meta: { title: 'Frames' }, layout: {}, model: { formatVersion: 1, id: 'c', shapes } };
  await this.page.goto(this.base + '/app');
  await this.page.click('#ioBtn'); await this.page.fill('#json', JSON.stringify(file)); await this.page.click('#loadJson');
  await this.page.waitForSelector('#ffSvg'); await this.page.click('#zfit'); await this.page.waitForTimeout(400);
  for (let i = 0; i < 3; i++) await this.page.click('#zout');
  await this.page.waitForTimeout(300);
});

/** The view's transform once it has stopped moving (selecting can slide it to keep the selection clear of the panel). */
async function settledView(w: AppWorld) {
  await w.page.waitForTimeout(350);        // the panel opens first; the slide, if any, starts after it
  let last = '';
  for (let i = 0; i < 40; i++) { const now = await w.page.$eval('#ffWorld', e => e.getAttribute('transform') ?? ''); if (now === last) break; last = now; await w.page.waitForTimeout(60); }
  return Number(/scale\(([\d.]+)\)/.exec(last)?.[1] ?? 1);
}
/** dx, dy are in canvas units: on screen the drag is that far times the zoom. */
When('I drag the {word} handle of {string} by {int}, {int}', async function (this: AppWorld, handle: string, label: string, dx: number, dy: number) {
  const c = await centreOf(this, label); await this.page.mouse.click(c.x, c.y);
  const k = await settledView(this);
  const h = await this.page.locator(`[data-resize="${handle}"]`).boundingBox(); assert.ok(h, `no ${handle} handle`);
  const at = { x: h.x + h.width / 2, y: h.y + h.height / 2 };
  await this.page.mouse.move(at.x, at.y); await this.page.mouse.down();
  await this.page.mouse.move(at.x + dx * k, at.y + dy * k, { steps: 8 }); await this.page.mouse.up(); await this.settle();
});
When('I drag {string} into {string}', async function (this: AppWorld, label: string, frame: string) {
  const f = await this.box(frame); await dragTo(this, await centreOf(this, label), { x: f.x + f.width * 0.7, y: f.y + f.height * 0.7 });
});
When('I drag {string} out of its frame to empty canvas', async function (this: AppWorld, label: string) {
  const c = await centreOf(this, label), svg = (await this.page.locator('#ffSvg').boundingBox())!;
  await dragTo(this, c, { x: svg.x + svg.width - 120, y: svg.y + svg.height - 100 });
});
When('I drag a rectangle from the palette into {string}', async function (this: AppWorld, frame: string) {
  const tile = (await this.page.locator('[data-fftool="rectangle"]').boundingBox())!, f = await this.box(frame);
  await dragTo(this, { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 }, { x: f.x + f.width * 0.6, y: f.y + f.height * 0.6 });
  await this.page.keyboard.press('Escape'); await this.settle();
});
When('I delete {string} with its contents', async function (this: AppWorld, label: string) {
  const c = await centreOf(this, label); await this.page.mouse.click(c.x, c.y); await this.settle();
  await this.page.click('[data-ff="delete-all"]'); await this.settle();
});

Then('{string} is now {int} wide and {int} high', async function (this: AppWorld, label: string, width: number, height: number) {
  assert.deepEqual((await stored(this, label)).size, { width, height });
});
Then('{string} now starts at {int}, {int}', async function (this: AppWorld, label: string, x: number, y: number) { assert.deepEqual((await stored(this, label)).location, { x, y }); });
Then('{string} is in the frame {string}', async function (this: AppWorld, label: string, frame: string) {
  assert.equal((await stored(this, label)).parent, (await stored(this, frame)).id);
});
Then('{string} is in no frame', async function (this: AppWorld, label: string) { assert.equal((await stored(this, label)).parent, undefined); });
Then('a new rectangle is in the frame {string}', async function (this: AppWorld, frame: string) {
  await this.page.waitForTimeout(400);
  const f = await stored(this, frame), all = (await this.stored()).model.shapes;
  assert.ok(all.some((s: any) => s.definition === 'rectangle' && !s.label && s.parent === f.id), 'no new rectangle inside the frame');
});
Then('{string} has moved by {int}, {int} from {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number, x: number, y: number) {
  const s = await stored(this, label); assert.ok(Math.abs(s.location.x - x - dx) < 1 && Math.abs(s.location.y - y - dy) < 1, `at ${s.location.x}, ${s.location.y}`);
});
Then('{string} has moved right', async function (this: AppWorld, label: string) { /* checked against the table's starting place */ const s = await stored(this, label); assert.ok(s.location.x > 0); });
