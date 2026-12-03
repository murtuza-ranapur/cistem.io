import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { add } from '../../src/core/edits';
import { brokenOutline, drawnOutline, outlinePathData, outlinePieces } from '../../src/core/outline';
import type { Measure, Path, PathStep } from '../../src/core/model';
import { plainShapes } from '../../src/shapes/plain';
import type { CoreWorld } from './world';

Given('the plain shapes', function (this: CoreWorld) {
  this.definitions = { ...this.definitions, ...Object.fromEntries(plainShapes.map(d => [d.id, d])) };
});

Given('a(n) {string} called {string} at {int}, {int} with {string} {int}', function (this: CoreWorld, kind: string, name: string, x: number, y: number, property: string, value: number) {
  this.apply(add(name, kind, { x, y }, { label: name, properties: { [property]: value } }));
});

const pathData = (world: CoreWorld, name: string) => { const s = world.shape(name); return outlinePathData(s, world.definitions[s.definition]); };

Then('the outline of {string} is {string}', function (this: CoreWorld, name: string, expected: string) { assert.equal(pathData(this, name), expected); });
Then('the outline of {string} includes {string}', function (this: CoreWorld, name: string, part: string) { assert.ok(pathData(this, name).includes(part), `${pathData(this, name)} does not include ${part}`); });
Then('the outline of {string} starts at {int}, {int}', function (this: CoreWorld, name: string, x: number, y: number) { assert.ok(pathData(this, name).startsWith(`M ${x} ${y} `), pathData(this, name)); });
Then('the outline of {string} has {int} piece(s)', function (this: CoreWorld, name: string, pieces: number) { assert.equal(pathData(this, name).split('M ').length - 1, pieces); });
Then('{string} has no outline', function (this: CoreWorld, name: string) { assert.equal(pathData(this, name), ''); });

Then('the kind of shape {string} has a sound outline', function (this: CoreWorld, kind: string) { assert.deepEqual(brokenOutline(this.definitions[kind].outline), []); });
Then('a(n) {string} stays inside its box at {int} by {int}', function (this: CoreWorld, kind: string, width: number, height: number) {
  const shape = { id: 'probe', definition: kind, location: { x: 1000, y: 2000 }, size: { width, height } };
  for (const step of drawnOutline(shape, this.definitions[kind])) {
    if (step.kind === 'close') continue;
    assert.ok(step.to.x >= 1000 && step.to.x <= 1000 + width && step.to.y >= 2000 && step.to.y <= 2000 + height, `${step.kind} to ${step.to.x}, ${step.to.y} is outside the box`);
  }
});

/**
 * An outline written as text, for the scenarios about outlines that can't be drawn:
 *   "move 0,0; line 1,0; arc 1,1 radii 10,10 clockwise; curve 0,1 through 0.5,0.5 0.2,0.8; close"
 * Positions are fractions of the shape; a radius is a fixed distance.
 */
function outlineFromText(text: string): Path {
  const fraction = (v: string): Measure => ({ fraction: Number(v), offset: 0 }), fixed = (v: string): Measure => ({ fraction: 0, offset: Number(v) });
  const pair = (word: string | undefined, as: (v: string) => Measure) => word ? word.split(',').map(as) : [];
  return { steps: text.split(';').map(s => s.trim()).filter(Boolean).map((s): PathStep => {
    const [kind, to, ...rest] = s.split(/\s+/), [x, y] = pair(to ?? '0,0', fraction);
    const controls = rest[0] === 'radii' ? pair(rest[1], fixed) : rest[0] === 'through' ? rest.slice(1).flatMap(w => pair(w, fraction)) : [];
    const turning = rest.includes('clockwise') ? { clockwise: true } : rest.includes('anticlockwise') ? { clockwise: false } : {};
    return { kind: kind as PathStep['kind'], x, y, controls, ...turning };
  }) };
}
let checked: string[] = [];
When('I check the outline {string}', function (this: CoreWorld, text: string) { checked = brokenOutline(outlineFromText(text)); });
Then('the outline is sound', function () { assert.deepEqual(checked, []); });
Then('the outline is refused because {string}', function (this: CoreWorld, why: string) { assert.ok(checked.includes(why), `refused because: ${checked.join('; ') || 'nothing'}`); });
Then('piece {int} of the outline of {string} is shaded', function (this: CoreWorld, n: number, name: string) {
  const s = this.shape(name); assert.equal(outlinePieces(s, this.definitions[s.definition])[n - 1]?.shade, true);
});
Then('piece {int} of the outline of {string} is not shaded', function (this: CoreWorld, n: number, name: string) {
  const s = this.shape(name); assert.equal(outlinePieces(s, this.definitions[s.definition])[n - 1]?.shade, false);
});
