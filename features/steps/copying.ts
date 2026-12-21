import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { copied, copies } from '../../src/core/clipboard';
import { insert } from '../../src/core/edits';
import { isLine, type ConnectorShape, type Point } from '../../src/core/model';
import type { CoreWorld } from './world';
import { kind } from './kinds';

/** A copy of "Orders" is called "copy of Orders", so a scenario can name it. */
const copyOf = (name: string) => `copy of ${name}`;

Given('the kind of line {string}, which is a connection', function (this: CoreWorld, id: string) {
  this.definitions = { ...this.definitions, [id]: kind(id, { connectable: false, connection: true }) };
});
Given('this canvas does not take the kind {string}', function (this: CoreWorld, id: string) { this.untaken.add(id); });

When('I copy {string}', function (this: CoreWorld, names: string) { this.clip = copied(this.editor.current, names.split(', ')); });

function paste(world: CoreWorld, by: Point, after?: string) {
  const definitions = Object.fromEntries(Object.entries(world.catalogue.definitions).filter(([id]) => !world.untaken.has(id)));
  // ids are asked for in the order the shapes were copied, then one for each group
  const names = world.clip.filter(s => definitions[s.definition]).map(s => copyOf(s.id));
  let n = 0;
  const made = copies(world.editor.current, world.clip, {
    newId: () => names[n++] ?? `copied group ${n}`, by, definitions,
    ...(after !== undefined && { inside: world.shape(after).parent ?? null }),
  });
  world.left = made.left;
  world.apply(insert(made.shapes, after));
}
When('I paste it {int}, {int} away', function (this: CoreWorld, x: number, y: number) { paste(this, { x, y }); });
When('I paste it before {string} in the order', function (this: CoreWorld, before: string) {
  const made = copies(this.editor.current, this.clip, { newId: () => copyOf(this.clip[0].id), by: { x: 0, y: 0 }, definitions: this.catalogue.definitions });
  this.apply(insert(made.shapes, undefined, before));
});
When('I paste it after {string} in the order', function (this: CoreWorld, after: string) { paste(this, { x: 0, y: 0 }, after); });

Then('what is copied is {string}', function (this: CoreWorld, names: string) { assert.equal(this.clip.map(s => s.id).join(', '), names); });
Then('the copy of {string} is at {int}, {int}', function (this: CoreWorld, name: string, x: number, y: number) { assert.deepEqual(this.shape(copyOf(name)).location, { x, y }); });
Then('the copy of {string} is inside the copy of {string}', function (this: CoreWorld, name: string, parent: string) { assert.equal(this.shape(copyOf(name)).parent, copyOf(parent)); });
Then('the copy of {string} is inside {string}', function (this: CoreWorld, name: string, parent: string) { assert.equal(this.shape(copyOf(name)).parent, parent); });

const line = (world: CoreWorld, name: string): ConnectorShape => { const s = world.shape(copyOf(name)); assert.ok(isLine(s)); return s; };
Then('the copy of {string} runs from the copy of {string} to the copy of {string}', function (this: CoreWorld, name: string, a: string, b: string) {
  const l = line(this, name); assert.equal(l.start?.shape, copyOf(a)); assert.equal(l.end?.shape, copyOf(b));
});
Then('the copy of {string} runs from the copy of {string} to {string}', function (this: CoreWorld, name: string, a: string, b: string) {
  const l = line(this, name); assert.equal(l.start?.shape, copyOf(a)); assert.equal(l.end?.shape, b);
});
Then('the copy of {string} starts at the copy of {string} and its end is loose', function (this: CoreWorld, name: string, a: string) {
  const l = line(this, name); assert.equal(l.start?.shape, copyOf(a)); assert.equal(l.end, undefined); assert.ok(l.endLocation);
});

Then('the copy of {string} and the copy of {string} are in the same group', function (this: CoreWorld, a: string, b: string) {
  const g = this.shape(copyOf(a)).groupId; assert.ok(g !== undefined); assert.equal(this.shape(copyOf(b)).groupId, g);
});
Then('that group is not the group of {string}', function (this: CoreWorld, name: string) {
  assert.notEqual(this.shape(copyOf(name)).groupId, this.shape(name).groupId);
});
Then('the copy of {string} is in no group', function (this: CoreWorld, name: string) { assert.equal(this.shape(copyOf(name)).groupId, undefined); });
Then('there is no copy of {string}', function (this: CoreWorld, name: string) { assert.equal(this.editor.current.shapes.some(s => s.id === copyOf(name)), false); });
Then('{int} of what was copied was left out', function (this: CoreWorld, n: number) { assert.equal(this.left, n); });
Then('the shapes are in the order {string}', function (this: CoreWorld, names: string) { assert.equal(this.editor.current.shapes.map(s => s.id).join(', '), names); });
