import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { editsBetween, editsToMake } from '../../src/core/diff';
import { changeAll } from '../../src/core/editor';
import { Refused, type Edit } from '../../src/core/edits';
import type { Shape } from '../../src/core/model';
import type { CoreWorld } from './world';

let said: Edit[] = [];

/** The shape as it is, with what the scenario gives laid over it (null: without that). */
When('{string} is made into:', function (this: CoreWorld, name: string, json: string) {
  const before = this.shape(name), over = JSON.parse(json) as Record<string, unknown>;
  const after = { ...before, ...over } as Record<string, unknown>;
  for (const [key, value] of Object.entries(over)) if (value === null) delete after[key];
  said = [];
  try {
    said = editsBetween(before, after as unknown as Shape);
    // all of them together: one step to undo
    if (said.length) this.editor = changeAll(this.editor, said, this.catalogue);
  } catch (e) { if (!(e instanceof Refused)) throw e; this.refusal = e.message; }
});
Then('that is said as {string}', function (this: CoreWorld, commands: string) { assert.equal(said.map(e => e.command).join(', '), commands); });
Then('{string} holds:', function (this: CoreWorld, name: string, json: string) {
  const shape = this.shape(name) as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(JSON.parse(json) as Record<string, unknown>)) assert.deepEqual(shape[key], value, key);
});

/**
 * The named shapes, as they are, made into a list: a name is that shape; "X inside Y" is it inside Y; "a frame
 * called X" is a new shape. A shape named without "inside" is inside what it is inside now ("inside nothing": taken out).
 */
When('the shapes {string} are made into {string}', function (this: CoreWorld, names: string, list: string) {
  const before = names.split(', ').map(name => this.shape(name));
  const after = list.split(', ').map(entry => {
    const inside = / inside (\S+)$/.exec(entry)?.[1], named = entry.replace(/ inside \S+$/, '');
    const made = /^an? (\S+) called (\S+)$/.exec(named), name = made ? made[2] : named;
    const shape: Shape = made ? { id: name, definition: made[1], location: { x: 0, y: 0 }, size: { width: 100, height: 60 } } : { ...this.shape(name) };
    if (inside === 'nothing') delete shape.parent; else if (inside) shape.parent = inside;
    return shape;
  });
  said = [];
  try {
    said = editsToMake(this.editor.current, before, after);
    if (said.length) this.editor = changeAll(this.editor, said, this.catalogue);
  } catch (e) { if (!(e instanceof Refused)) throw e; this.refusal = e.message; }
});
Then('{string} is inside nothing', function (this: CoreWorld, name: string) { assert.equal(this.shape(name).parent, undefined); });
