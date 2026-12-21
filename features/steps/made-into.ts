import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { editsBetween } from '../../src/core/diff';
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
