import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { add, move, resize, remove, putInside, takeOut, group, ungroup, reorder, place as putInOrder } from '../../src/core/edits';
import { undo, redo, openEditor } from '../../src/core/editor';
import { emptyCanvas, shapeById } from '../../src/core/model';
import type { CoreWorld } from './world';
import { kind } from './kinds';

Given('an empty canvas', function (this: CoreWorld) { this.editor = openEditor(emptyCanvas('canvas')); });

Given('the kinds of shape {string} and {string}', function (this: CoreWorld, a: string, b: string) {
  this.definitions = { ...this.definitions, ...Object.fromEntries([a, b].map(id => [id, kind(id)])) };
});
Given('the kind of shape {string}, which can contain other shapes', function (this: CoreWorld, id: string) {
  this.definitions = { ...this.definitions, [id]: kind(id, { canContain: true }) };
});

// "Given a …" and "When I add a …" do the same thing; the first reads better when setting a scene.
const place = function (this: CoreWorld, kind: string, name: string, x: number, y: number) { this.apply(add(name, kind, { x, y }, { label: name })); };
Given('a(n) {string} called {string} at {int}, {int}', place);
When('I add a(n) {string} called {string} at {int}, {int}', place);
When('I try to add a(n) {string} called {string} at {int}, {int}', function (this: CoreWorld, kind: string, name: string, x: number, y: number) { this.attempt(add(name, kind, { x, y }, { label: name })); });

const placeInside = function (this: CoreWorld, kind: string, name: string, x: number, y: number, parent: string) { this.apply(add(name, kind, { x, y }, { label: name, parent })); };
Given('a(n) {string} called {string} at {int}, {int} inside {string}', placeInside);
When('I add a(n) {string} called {string} at {int}, {int} inside {string}', placeInside);
When('I try to add a(n) {string} called {string} at {int}, {int} inside {string}', function (this: CoreWorld, kind: string, name: string, x: number, y: number, parent: string) { this.attempt(add(name, kind, { x, y }, { label: name, parent })); });
When('I put {string} inside {string}', function (this: CoreWorld, name: string, parent: string) { this.apply(putInside(name, parent)); });
When('I try to put {string} inside {string}', function (this: CoreWorld, name: string, parent: string) { this.attempt(putInside(name, parent)); });
When('I take {string} out of its container', function (this: CoreWorld, name: string) { this.apply(takeOut(name)); });

When('I move {string} by {int}, {int}', function (this: CoreWorld, name: string, dx: number, dy: number) { this.apply(move(name, dx, dy)); });
When('I move {string} by {int}, {int} on its own', function (this: CoreWorld, name: string, dx: number, dy: number) { this.apply(move(name, dx, dy, true)); });
When('I try to move {string} by {int}, {int}', function (this: CoreWorld, name: string, dx: number, dy: number) { this.attempt(move(name, dx, dy)); });

When('I resize {string} to {int} by {int}', function (this: CoreWorld, name: string, w: number, h: number) { this.apply(resize(name, w, h)); });
When('I resize {string} to {int} by {int}, starting at {int}, {int}', function (this: CoreWorld, name: string, w: number, h: number, x: number, y: number) { this.apply(resize(name, w, h, { x, y })); });
When('I try to resize {string} to {int} by {int}', function (this: CoreWorld, name: string, w: number, h: number) { this.attempt(resize(name, w, h)); });

When('I delete {string}', function (this: CoreWorld, name: string) { this.apply(remove(name)); });
When('I delete {string} and everything inside it', function (this: CoreWorld, name: string) { this.apply(remove(name, true)); });
When('I try the command {string} on {string}', function (this: CoreWorld, command: string, name: string) { this.attempt({ command, shapeId: name, values: {} }); });

// A group needs an id; the scenarios never mention it, so it is made from the names.
When('I group {string}', function (this: CoreWorld, names: string) { this.apply(group(names.split(', '), 'group of ' + names)); });
When('I try to group {string}', function (this: CoreWorld, names: string) { this.attempt(group(names.split(', '), 'group of ' + names)); });
When('I ungroup {string}', function (this: CoreWorld, name: string) { this.apply(ungroup(this.shape(name).groupId ?? '')); });

When('I bring {string} to the front', function (this: CoreWorld, name: string) { this.apply(reorder(name, 'front')); });
When('I send {string} to the back', function (this: CoreWorld, name: string) { this.apply(reorder(name, 'back')); });
When('I bring {string} forward', function (this: CoreWorld, name: string) { this.apply(reorder(name, 'forward')); });
When('I put {string} before {string} in the order', function (this: CoreWorld, name: string, before: string) { this.attempt(putInOrder(name, { before })); });
When('I put {string} after {string} in the order', function (this: CoreWorld, name: string, after: string) { this.attempt(putInOrder(name, { after })); });
When('I send {string} backward', function (this: CoreWorld, name: string) { this.apply(reorder(name, 'backward')); });

When('I undo', function (this: CoreWorld) { this.editor = undo(this.editor); });
When('I redo', function (this: CoreWorld) { this.editor = redo(this.editor); });

Then('the canvas has {int} shape(s)', function (this: CoreWorld, n: number) { assert.equal(this.editor.current.shapes.length, n); });
Then('{string} is a {string}', function (this: CoreWorld, name: string, kind: string) { assert.equal(this.shape(name).definition, kind); });
Then('{string} is at {int}, {int}', function (this: CoreWorld, name: string, x: number, y: number) { assert.deepEqual(this.shape(name).location, { x, y }); });
Then('{string} is {int} wide and {int} high', function (this: CoreWorld, name: string, width: number, height: number) { assert.deepEqual(this.shape(name).size, { width, height }); });
Then('there is no shape called {string}', function (this: CoreWorld, name: string) { assert.equal(shapeById(this.editor.current, name), undefined); });
Then('the shapes from back to front are {string}', function (this: CoreWorld, names: string) { assert.deepEqual(this.editor.current.shapes.map(s => s.id), names.split(', ')); });
Then('the edit is refused because {string}', function (this: CoreWorld, why: string) { assert.equal(this.refusal, why); });
Then('{string} is inside {string}', function (this: CoreWorld, name: string, parent: string) { assert.equal(this.shape(name).parent, parent); });
Then('{string} is not inside anything', function (this: CoreWorld, name: string) { assert.equal(this.shape(name).parent, undefined); });
Then('{string} and {string} are in the same group', function (this: CoreWorld, a: string, b: string) {
  assert.notEqual(this.shape(a).groupId, undefined); assert.equal(this.shape(a).groupId, this.shape(b).groupId);
});
Then('{string} and {string} are not in the same group', function (this: CoreWorld, a: string, b: string) {
  assert.ok(this.shape(a).groupId === undefined || this.shape(a).groupId !== this.shape(b).groupId);
});
Then('{string} is not in a group', function (this: CoreWorld, name: string) { assert.equal(this.shape(name).groupId, undefined); });
