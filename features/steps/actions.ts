/** Steps for actions: what can be done to a selection, and doing it. */
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { actionsFor, type Action } from '../../src/actions/action';
import { changeAll } from '../../src/core/editor';
import { shapeById } from '../../src/core/model';
import type { CoreWorld } from './world';

/** The selection is not part of the canvas: the scenario holds it. */
const selection = new WeakMap<CoreWorld, string[]>();
const actions = (w: CoreWorld): Action[] => actionsFor(w.editor.current, selection.get(w) ?? [], w.catalogue);
const named = (w: CoreWorld, label: string): Action => { const a = actions(w).find(x => x.label === label); assert.ok(a, `no action "${label}" among: ${actions(w).map(x => x.label).join(', ')}`); return a; };
const value = (text: string) => text === 'true' ? true : text === 'false' ? false : text;

Given('{string} is selected', function (this: CoreWorld, names: string) { selection.set(this, names.split(', ')); });
Given('nothing is selected', function (this: CoreWorld) { selection.set(this, []); });

When('I do {string}', function (this: CoreWorld, label: string) { this.editor = changeAll(this.editor, named(this, label).edits(), this.catalogue); });
When('I do {string} with {string}', function (this: CoreWorld, label: string, choice: string) { this.editor = changeAll(this.editor, named(this, label).edits(value(choice)), this.catalogue); });

Then('there are no actions', function (this: CoreWorld) { assert.deepEqual(actions(this), []); });
Then('the actions include {string}', function (this: CoreWorld, labels: string) { for (const l of labels.split(', ')) named(this, l); });
Then('the actions do not include {string}', function (this: CoreWorld, labels: string) {
  const have = actions(this).map(a => a.label);
  for (const l of labels.split(', ')) assert.ok(!have.includes(l), `"${l}" is offered`);
});
Then('the action {string} offers {string}', function (this: CoreWorld, label: string, choices: string) { assert.deepEqual(named(this, label).choices.map(String), choices.split(', ')); });
Then('the action {string} is now {string}', function (this: CoreWorld, label: string, now: string) { assert.equal(String(named(this, label).current), now); });
Then('there is no {string} on the canvas', function (this: CoreWorld, name: string) { assert.equal(shapeById(this.editor.current, name), undefined); });
Then('there is a {string} on the canvas', function (this: CoreWorld, name: string) { assert.ok(shapeById(this.editor.current, name)); });
