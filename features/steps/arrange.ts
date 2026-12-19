import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { openEditor } from '../../src/core/editor';
import type { Box, Point, Shape } from '../../src/core/model';
import { kinds } from '../../src/kinds';
import { arrange } from '../../src/kinds/sequence/arrange';
import type { CoreWorld } from './world';

const shapes = (w: CoreWorld) => w.editor.current.shapes;
const said = (s: Shape) => s.label ?? String(s.properties?.text ?? s.properties?.guard ?? '');
const called = (w: CoreWorld, definition: string | string[], text: string) => {
  const s = shapes(w).find(s => [definition].flat().includes(s.definition) && said(s) === text); assert.ok(s, `nothing called "${text}"`); return s;
};
const drawn = (w: CoreWorld) => arrange(w.editor.current);
const boxOf = (w: CoreWorld, s: Shape): Box => { const b = drawn(w).boxes.get(s.id); assert.ok(b, `${said(s)} is given no box`); return b; };
const lineOf = (w: CoreWorld, text: string): Point[] => { const l = drawn(w).lines.get(called(w, 'message', text).id); assert.ok(l, `${text} is given no line`); return l; };
/** The x of a participant's lifeline: the middle of its head. */
const lifeline = (w: CoreWorld, name: string) => { const b = boxOf(w, called(w, 'participant', name)); return b.x + b.width / 2; };
const within = (inner: Box, outer: Box) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const holds = (b: Box, p: Point) => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
const list = (text: string) => text.split(',').map(t => t.trim());

When('the lifeline {string} is listed first', function (this: CoreWorld, name: string) {
  const c = this.editor.current, moved = called(this, 'participant', name);
  this.editor = openEditor({ ...c, shapes: [moved, ...c.shapes.filter(s => s !== moved)] });
});

Then('the heads are drawn left to right as {string}', function (this: CoreWorld, names: string) {
  const heads = shapes(this).filter(s => s.definition === 'participant').map(s => ({ name: said(s), x: boxOf(this, s).x })).sort((a, b) => a.x - b.x);
  assert.equal(heads.map(h => h.name).join(', '), names);
});
Then('every head is drawn at the same height', function (this: CoreWorld) {
  const tops = new Set(shapes(this).filter(s => s.definition === 'participant').map(s => `${boxOf(this, s).y}/${boxOf(this, s).height}`));
  assert.equal(tops.size, 1);
});
Then('the steps are drawn top to bottom as {string}', function (this: CoreWorld, names: string) {
  const a = drawn(this);
  const steps = shapes(this).filter(s => s.definition === 'message' || s.definition === 'row-note').map(s => ({ name: said(s), y: a.lines.get(s.id)?.[0].y ?? a.boxes.get(s.id)!.y })).sort((p, q) => p.y - q.y);
  assert.equal(steps.map(s => s.name).join(', '), names);
});
Then('the message {string} is drawn level, from the lifeline of {string} to the lifeline of {string}', function (this: CoreWorld, text: string, from: string, to: string) {
  const l = lineOf(this, text);
  assert.equal(l.length, 2); assert.equal(l[0].y, l[1].y, 'level');
  assert.deepEqual([l[0].x, l[1].x], [lifeline(this, from), lifeline(this, to)]);
});
Then('the message {string} leaves and comes back to the lifeline of {string}', function (this: CoreWorld, text: string, name: string) {
  const l = lineOf(this, text), x = lifeline(this, name);
  assert.equal(l[0].x, x); assert.equal(l.at(-1)!.x, x);
  assert.ok(l.some(p => p.x > x), 'it goes out to the right'); assert.ok(l.at(-1)!.y > l[0].y, 'it comes back lower down');
});
Then('the block {string} is drawn round the messages {string}', function (this: CoreWorld, guard: string, names: string) {
  const b = boxOf(this, called(this, 'block', guard));
  for (const name of list(names)) for (const p of lineOf(this, name)) assert.ok(holds(b, p), `${name} runs outside the block`);
});
Then('the branch {string} is drawn inside the block {string}', function (this: CoreWorld, branch: string, block: string) {
  assert.ok(within(boxOf(this, called(this, 'branch', branch)), boxOf(this, called(this, 'block', block))));
});
Then('the branch {string} is drawn round the message {string} and not {string}', function (this: CoreWorld, branch: string, inside: string, outside: string) {
  const b = boxOf(this, called(this, 'branch', branch));
  assert.ok(lineOf(this, inside).every(p => holds(b, p)), `${inside} is not in the branch`);
  assert.ok(!lineOf(this, outside).some(p => holds(b, p)), `${outside} is in the branch`);
});
Then('the note {string} is drawn across the lifelines of {string} and {string}', function (this: CoreWorld, text: string, a: string, b: string) {
  const box = boxOf(this, called(this, 'row-note', text));
  for (const name of [a, b]) { const x = lifeline(this, name); assert.ok(x > box.x && x < box.x + box.width, `the note does not reach ${name}`); }
});
Then('every shape of the sequence is still stored at 0, 0', function (this: CoreWorld) {
  drawn(this);
  for (const s of shapes(this).filter(s => ['participant', 'message', 'row-note', 'block', 'branch'].includes(s.definition))) assert.deepEqual(s.location, { x: 0, y: 0 }, said(s));
});
Then('the kind does not place {string}', function (this: CoreWorld, name: string) {
  const s = shapes(this).find(s => s.label === name)!; const a = drawn(this);
  assert.equal(a.boxes.has(s.id) || a.lines.has(s.id), false);
});
Then('the {string} kind does not arrange its shapes', function (this: CoreWorld, id: string) { assert.equal(kinds[id].arrange, undefined); });
