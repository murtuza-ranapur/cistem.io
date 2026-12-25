/** How a smooth line runs, and where a system's call joins its cards. */
import assert from 'node:assert/strict';
import { routeMiddle, routePath } from '../src/diagrams/freeform/route';
import { ends } from '../src/kinds/system/arrange';
import { pathBetween } from '../src/diagrams/system/geometry';
import type { Canvas, ConnectorShape } from '../src/core/model';

const p = { x: 100, y: 50 }, q = { x: 400, y: 250 };
// one sweep, square to each side: the curve a system's connection has always been
assert.equal(routePath([p, q], 'smooth', { start: 'right', end: 'left' }), pathBetween(p, q, 'e', 'w'));
assert.equal(routePath([p, q], 'smooth', { start: 'bottom', end: 'top' }), pathBetween(p, q, 's', 'n'));
// its label sits on the middle of the sweep
assert.deepEqual(routeMiddle([p, q], 'smooth', { start: 'right', end: 'left' }), { x: 250, y: 150 });
// a free end, or a bend: a curve through its points, as a curved line is
assert.equal(routePath([p, q], 'smooth', { start: 'right' }), routePath([p, q], 'curved'));
assert.equal(routePath([p, { x: 200, y: 200 }, q], 'smooth', { start: 'right', end: 'left' }), routePath([p, { x: 200, y: 200 }, q], 'curved'));

// a call joins each card on the side the other lies, at the middle of the card's header
const call = (more: Partial<ConnectorShape> = {}): ConnectorShape => ({ id: 'e', definition: 'call', location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, start: { shape: 'a' }, end: { shape: 'b' }, bends: [], ...more });
const boxes: Record<string, { x: number; y: number; width: number; height: number }> = { a: { x: 0, y: 0, width: 200, height: 90 }, b: { x: 400, y: 20, width: 200, height: 300 }, below: { x: 20, y: 400, width: 200, height: 90 } };
const of = (id: string) => boxes[id], canvas = {} as Canvas;
assert.deepEqual(ends(canvas, call(), of), { start: { at: { x: 200, y: 41 }, side: 'right' }, end: { at: { x: 400, y: 61 }, side: 'left' } });   // an opened card: still at its header (82 tall)
assert.deepEqual(ends(canvas, call({ end: { shape: 'below' } }), of), { start: { at: { x: 100, y: 90 }, side: 'bottom' }, end: { at: { x: 120, y: 400 }, side: 'top' } });
// an end put on a side by hand, a line with bends, a plain arrow: as on any canvas
assert.equal(ends(canvas, call({ start: { shape: 'a', surface: 'top' } }), of), undefined);
assert.equal(ends(canvas, call({ bends: [{ x: 1, y: 1 }] }), of), undefined);
assert.equal(ends(canvas, call({ definition: 'arrow' }), of), undefined);
console.log('route ok');
