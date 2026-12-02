import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { add, move, putInside, takeOut, setLabel } from '../../src/core/edits';
import { changeAll } from '../../src/core/editor';
import { Refused } from '../../src/core/edits';
import { containerAt, drawnBoxes, type Measurer } from '../../src/core/box';
import { insideOf, isLine, type Box } from '../../src/core/model';
import { linePoints } from '../../src/core/geometry';
import { capabilities } from '../../src/capabilities';
import type { CoreWorld } from './world';

// The core cannot measure text; whoever draws tells it how big a label is. Scenarios use a simple ruler.
let ruler: Measurer = () => ({ width: 0, height: 0 });
let before: Map<string, Box> | null = null;
Given('text is measured as {int} wide for each letter and {int} high', function (this: CoreWorld, perLetter: number, high: number) {
  ruler = shape => shape.label ? { width: shape.label.length * perLetter, height: high } : { width: 0, height: 0 };
  before = null;
});

const catalogue = (w: CoreWorld) => ({ definitions: w.definitions, capabilities });
const boxes = (w: CoreWorld) => drawnBoxes(w.editor.current, catalogue(w), ruler);
const box = (w: CoreWorld, name: string) => { const b = boxes(w).get(w.shape(name).id); assert.ok(b); return b; };

Given('a(n) {string} called {string} at {int}, {int}, {int} wide and {int} high', function (this: CoreWorld, kind: string, name: string, x: number, y: number, width: number, height: number) {
  this.apply(add(name, kind, { x, y }, { label: name, size: { width, height } }));
});
Given('a(n) {string} called {string} at {int}, {int}, {int} wide and {int} high, inside {string}', function (this: CoreWorld, kind: string, name: string, x: number, y: number, width: number, height: number, parent: string) {
  this.apply(add(name, kind, { x, y }, { label: name, size: { width, height }, parent }));
});
Given('a(n) {string} with no label called {string} at {int}, {int}', function (this: CoreWorld, kind: string, name: string, x: number, y: number) { this.apply(add(name, kind, { x, y })); });
Given('a(n) {string} with no label called {string} at {int}, {int}, {int} wide and {int} high', function (this: CoreWorld, kind: string, name: string, x: number, y: number, width: number, height: number) { this.apply(add(name, kind, { x, y }, { size: { width, height } })); });
Given('a(n) {string} with no label called {string} at {int}, {int}, {int} wide and {int} high, inside {string}', function (this: CoreWorld, kind: string, name: string, x: number, y: number, width: number, height: number, parent: string) { this.apply(add(name, kind, { x, y }, { size: { width, height }, parent })); });
Given('a(n) {string} with no label called {string} at {int}, {int} inside {string}', function (this: CoreWorld, kind: string, name: string, x: number, y: number, parent: string) { this.apply(add(name, kind, { x, y }, { parent })); });
When('I label {string} {string}', function (this: CoreWorld, name: string, label: string) { this.apply(setLabel(name, label)); });

Then('{string} is drawn {int} wide and {int} high', function (this: CoreWorld, name: string, width: number, height: number) {
  const b = box(this, name); assert.deepEqual({ width: b.width, height: b.height }, { width, height });
});
Then('{string} is drawn at {int}, {int}', function (this: CoreWorld, name: string, x: number, y: number) { const b = box(this, name); assert.deepEqual({ x: b.x, y: b.y }, { x, y }); });
Then('{string} is drawn at {int}, {int}, {int} wide and {int} high', function (this: CoreWorld, name: string, x: number, y: number, width: number, height: number) { assert.deepEqual(box(this, name), { x, y, width, height }); });
Then('{string} is drawn from {int}, {int} to {int}, {int}', function (this: CoreWorld, name: string, x0: number, y0: number, x1: number, y1: number) {
  const line = this.shape(name); assert.ok(isLine(line));
  const all = boxes(this), points = linePoints(this.editor.current, line, id => all.get(id));
  assert.deepEqual([points[0], points.at(-1)], [{ x: x0, y: y0 }, { x: x1, y: y1 }]);
});

When('I note where everything is drawn', function (this: CoreWorld) { before = boxes(this); });
const under = (w: CoreWorld, x: number, y: number, moving: string | null, fromBefore: boolean) => {
  const canvas = w.editor.current, held = moving === null ? new Set<string>() : new Set([moving, ...insideOf(canvas, moving).map(s => s.id)]);
  return containerAt(canvas, catalogue(w), fromBefore && before ? before : boxes(w), { x, y }, held)?.id ?? 'nothing';
};
Then('the container at {int}, {int} is {string}', function (this: CoreWorld, x: number, y: number, name: string) { assert.equal(under(this, x, y, null, false), name); });
Then('there is no container at {int}, {int}', function (this: CoreWorld, x: number, y: number) { assert.equal(under(this, x, y, null, false), 'nothing'); });
Then('dropping {string} at {int}, {int} would put it in {string}', function (this: CoreWorld, moving: string, x: number, y: number, name: string) { assert.equal(under(this, x, y, moving, true), name); });
Then('dropping {string} at {int}, {int} would put it in no container', function (this: CoreWorld, moving: string, x: number, y: number) { assert.equal(under(this, x, y, moving, true), 'nothing'); });
Then('judged where things are now, the container at {int}, {int} is {string}', function (this: CoreWorld, x: number, y: number, name: string) { assert.equal(under(this, x, y, null, false), name); });

// one drag = several edits, one step
When('I drag {string} by {int}, {int} out of its container', function (this: CoreWorld, name: string, dx: number, dy: number) {
  this.editor = changeAll(this.editor, [move(name, dx, dy), takeOut(name)], catalogue(this));
});
When('I drag {string} by {int}, {int} into {string}', function (this: CoreWorld, name: string, dx: number, dy: number, parent: string) {
  this.editor = changeAll(this.editor, [move(name, dx, dy), putInside(name, parent)], catalogue(this));
});
When('I try to drag {string} by {int}, {int} into {string}', function (this: CoreWorld, name: string, dx: number, dy: number, parent: string) {
  this.refusal = null;
  try { this.editor = changeAll(this.editor, [move(name, dx, dy), putInside(name, parent)], catalogue(this)); }
  catch (e) { if (!(e instanceof Refused)) throw e; this.refusal = e.message; }
});
