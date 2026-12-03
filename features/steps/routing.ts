import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { attachPoint } from '../../src/core/geometry';
import { isLine, type Box, type Point, type Surface } from '../../src/core/model';
import { ROUTING, route, shapesNear, turns, type RouteEnd } from '../../src/core/routing';
import type { CoreWorld } from './world';

/** What the last line found: its route, and the two points its search ran between. */
let found: Point[] = [], between: [Point, Point] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

const boxOf = (w: CoreWorld, name: string): Box => { const s = w.shape(name); return { ...s.location, ...s.size }; };
const everyBox = (w: CoreWorld) => w.editor.current.shapes.filter(s => !isLine(s));
const end = (w: CoreWorld, side: Surface, name: string): RouteEnd => ({ at: attachPoint(boxOf(w, name), side), side });
const out: Record<Surface, Point> = { right: { x: 1, y: 0 }, left: { x: -1, y: 0 }, bottom: { x: 0, y: 1 }, top: { x: 0, y: -1 } };
const setOff = (e: RouteEnd, by: number): Point => e.side ? { x: e.at.x + out[e.side].x * by, y: e.at.y + out[e.side].y * by } : e.at;

function find(w: CoreWorld, from: RouteEnd, to: RouteEnd) {
  found = route(from, to, everyBox(w).map(s => ({ ...s.location, ...s.size })));
  const room = Math.abs(from.at.x - to.at.x) + Math.abs(from.at.y - to.at.y);
  const wa = Math.max(ROUTING.clearance, from.lead ?? 0), wb = Math.max(ROUTING.clearance, to.lead ?? 0), k = Math.min(1, room / (wa + wb));
  between = [setOff(from, wa * k), setOff(to, wb * k)];
}
When('a line finds its way from the {side} of {string} to the {side} of {string}', function (this: CoreWorld, s1: Surface, a: string, s2: Surface, b: string) { find(this, end(this, s1, a), end(this, s2, b)); });
When('a line finds its way from the {side} of {string} to the {side} of {string}, arriving straight for {int}', function (this: CoreWorld, s1: Surface, a: string, s2: Surface, b: string, lead: number) {
  find(this, end(this, s1, a), { ...end(this, s2, b), lead });
});
When('a line finds its way from {int}, {int} to {int}, {int}', function (this: CoreWorld, x0: number, y0: number, x1: number, y1: number) { find(this, { at: { x: x0, y: y0 } }, { at: { x: x1, y: y1 } }); });

const written = (points: Point[]) => points.map(p => `${p.x},${p.y}`).join(' ');
const heading = (a: Point, b: Point) => b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up';

Then('the route is {string}', function (expected: string) { assert.equal(written(found), expected); });
Then('the route arrives in a straight run of {int}', function (n: number) {
  const a = found[found.length - 2], b = found[found.length - 1];
  assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), n, written(found));
});
Then('the route has {int} turn(s)', function (n: number) { assert.equal(turns(found), n, written(found)); });
Then('the route sets off to the {word}', function (way: string) { assert.equal(heading(found[0], found[1]), way, written(found)); });
Then('the route arrives heading {word}', function (way: string) { assert.equal(heading(found[found.length - 2], found[found.length - 1]), way, written(found)); });

/** Does the run from a to b come within `by` of the box? The first and last runs are the line joining its own shapes. */
const near = (a: Point, b: Point, box: Box, by: number) =>
  Math.max(a.x, b.x) > box.x - by && Math.min(a.x, b.x) < box.x + box.width + by && Math.max(a.y, b.y) > box.y - by && Math.min(a.y, b.y) < box.y + box.height + by;
Then('the route keeps {int} clear of {string}', function (this: CoreWorld, by: number, name: string) {
  const box = boxOf(this, name);
  for (let k = 0; k < found.length - 1; k++) {
    const joining = k === 0 || k === found.length - 2;       // a line touches the shape it is attached to, and nothing more
    assert.ok(!near(found[k], found[k + 1], box, joining ? 0 : by), `${written(found)} comes within ${joining ? 0 : by} of ${name}`);
  }
});
Then('the route passes {word} {string}', function (this: CoreWorld, where: string, name: string) {
  const box = boxOf(this, name), over = found.filter((p, k) => k < found.length - 1 && p.y === found[k + 1].y && Math.max(p.x, found[k + 1].x) > box.x && Math.min(p.x, found[k + 1].x) < box.x + box.width);
  assert.ok(over.length, `${written(found)} does not pass ${name}`);
  for (const p of over) assert.ok(where === 'above' ? p.y < box.y : p.y > box.y + box.height, `${written(found)} is not ${where} ${name}`);
});
Then('the shapes looked at are {string}', function (this: CoreWorld, names: string) {
  const all = everyBox(this), boxes = all.map(s => ({ ...s.location, ...s.size }));
  const looked = shapesNear(between[0], between[1], boxes, ROUTING.clearance).near.map(b => all[boxes.indexOf(b)].id);
  assert.deepEqual([...looked].sort(), names.split(', ').sort());
});
