import { Given, When, Then, defineParameterType } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { connect, attach, free, bend, type LineEndValue } from '../../src/core/edits';
import { endPoint, linePoints, type LineEnd } from '../../src/core/geometry';
import { isLine, type ConnectorShape, type Point, type Surface } from '../../src/core/model';
import type { CoreWorld } from './world';
import { kind } from './kinds';

defineParameterType({ name: 'side', regexp: /left|right|top|bottom/, transformer: s => s as Surface });
defineParameterType({ name: 'lineEnd', regexp: /start|end/, transformer: s => s as LineEnd });
/** "150,80 180,80" → two points. */
const points = (text: string): Point[] => text.trim() === '' ? [] : text.trim().split(/\s+/).map(p => { const [x, y] = p.split(',').map(Number); return { x, y }; });
const on = (shape: string, surface: Surface, position = 0.5): LineEndValue => ({ shape, surface, position });

function theLine(world: CoreWorld, name: string): ConnectorShape {
  const s = world.shape(name);
  if (!isLine(s)) throw new Error(`"${name}" is not a line`);
  return s;
}

Given('the kind of shape {string}, which cannot be connected to', function (this: CoreWorld, id: string) {
  this.definitions = { ...this.definitions, [id]: kind(id, { connectable: false }) };
});
Given('the kind of line {string}', function (this: CoreWorld, id: string) {
  this.definitions = { ...this.definitions, [id]: kind(id, { connectable: false }) };
});

// drawing: from a shape or a place, to a shape or a place. A line leaves the right side and arrives on the left unless told otherwise.
const draw = function (this: CoreWorld, kind: string, name: string, from: LineEndValue | undefined, to: LineEndValue | undefined, attempt = false) {
  const edit = connect(name, kind, from, to, { label: name });
  if (attempt) this.attempt(edit); else this.apply(edit);
};
for (const [verb, attempt] of [['I draw', false], ['I try to draw', true], ['there is', false]] as const) {
  const step = verb === 'there is' ? Given : When, lead = `${verb} a(n) {string} called {string}`;
  step(`${lead} from {string} to {string}`, function (this: CoreWorld, kind: string, name: string, a: string, b: string) { draw.call(this, kind, name, on(a, 'right'), on(b, 'left'), attempt); });
  step(`${lead} from the {side} of {string} to the {side} of {string}`, function (this: CoreWorld, kind: string, name: string, sa: Surface, a: string, sb: Surface, b: string) { draw.call(this, kind, name, on(a, sa), on(b, sb), attempt); });
  step(`${lead} from {string} to {int}, {int}`, function (this: CoreWorld, kind: string, name: string, a: string, x: number, y: number) { draw.call(this, kind, name, on(a, 'right'), { x, y }, attempt); });
  step(`${lead} from {int}, {int} to {string}`, function (this: CoreWorld, kind: string, name: string, x: number, y: number, b: string) { draw.call(this, kind, name, { x, y }, on(b, 'left'), attempt); });
  step(`${lead} from {int}, {int} to {int}, {int}`, function (this: CoreWorld, kind: string, name: string, x0: number, y0: number, x1: number, y1: number) { draw.call(this, kind, name, { x: x0, y: y0 }, { x: x1, y: y1 }, attempt); });
}
When('I try to draw a(n) {string} called {string} from {string} to nowhere', function (this: CoreWorld, kind: string, name: string, a: string) { draw.call(this, kind, name, on(a, 'right'), undefined, true); });
When('I try to draw a(n) {string} called {string} from {string} to a point {float} along the left of {string}', function (this: CoreWorld, kind: string, name: string, a: string, position: number, b: string) { draw.call(this, kind, name, on(a, 'right'), on(b, 'left', position), true); });

When('I attach the {lineEnd} of {string} to {string}', function (this: CoreWorld, which: LineEnd, name: string, shape: string) { this.apply(attach(name, which, { shape, surface: which === 'start' ? 'right' : 'left', position: 0.5 })); });
When('I try to attach the {lineEnd} of {string} to {string}', function (this: CoreWorld, which: LineEnd, name: string, shape: string) { this.attempt(attach(name, which, { shape, surface: which === 'start' ? 'right' : 'left', position: 0.5 })); });
When('I attach the {lineEnd} of {string} to the {side} of {string}, {float} of the way along', function (this: CoreWorld, which: LineEnd, name: string, surface: Surface, shape: string, position: number) { this.apply(attach(name, which, { shape, surface, position })); });
When('I pull the {lineEnd} of {string} off to {int}, {int}', function (this: CoreWorld, which: LineEnd, name: string, x: number, y: number) { this.apply(free(name, which, { x, y })); });
When('I bend {string} through {string}', function (this: CoreWorld, name: string, through: string) { this.apply(bend(name, points(through))); });
When('I straighten {string}', function (this: CoreWorld, name: string) { this.apply(bend(name, [])); });
When('I try to bend {string} through {string}', function (this: CoreWorld, name: string, through: string) { this.attempt(bend(name, points(through))); });

Then('{string} runs from {int}, {int} to {int}, {int}', function (this: CoreWorld, name: string, x0: number, y0: number, x1: number, y1: number) {
  const line = theLine(this, name);
  assert.deepEqual([endPoint(this.editor.current, line, 'start'), endPoint(this.editor.current, line, 'end')], [{ x: x0, y: y0 }, { x: x1, y: y1 }]);
});
Then('{string} is drawn through {string}', function (this: CoreWorld, name: string, through: string) { assert.deepEqual(linePoints(this.editor.current, theLine(this, name)), points(through)); });
Then('{string} bends through {string}', function (this: CoreWorld, name: string, through: string) { assert.deepEqual(theLine(this, name).bends, points(through)); });
Then('{string} has no bends', function (this: CoreWorld, name: string) { assert.deepEqual(theLine(this, name).bends, []); });
Then('the {lineEnd} of {string} is attached to {string}', function (this: CoreWorld, which: LineEnd, name: string, shape: string) {
  const line = theLine(this, name); assert.equal(line[which]?.shape, shape); assert.equal(line[`${which}Location`], undefined);
});
Then('the {lineEnd} of {string} is free at {int}, {int}', function (this: CoreWorld, which: LineEnd, name: string, x: number, y: number) {
  const line = theLine(this, name); assert.equal(line[which], undefined); assert.deepEqual(line[`${which}Location`], { x, y });
});

When('I join {string} to {string} with a(n) {string} called {string}', function (this: CoreWorld, a: string, b: string, kind: string, name: string) {
  this.apply(connect(name, kind, { shape: a }, { shape: b }));
});
Then('the {lineEnd} of {string} has no side of its own', function (this: CoreWorld, which: LineEnd, name: string) {
  assert.deepEqual(theLine(this, name)[which], { shape: theLine(this, name)[which]?.shape });
});
