import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { load, save, type CanvasFile, type Loaded, type Migrations } from '../../src/core/file';
import { openEditor } from '../../src/core/editor';
import { Refused } from '../../src/core/edits';
import { capabilities } from '../../src/capabilities';
import type { CoreWorld } from './world';

interface Files { saved?: CanvasFile; loaded?: Loaded; before?: unknown; current?: number; migrations?: Record<number, (f: Record<string, unknown>) => Record<string, unknown>> }
const files = new WeakMap<CoreWorld, Files>();
const of = (w: CoreWorld): Files => { let f = files.get(w); if (!f) files.set(w, f = {}); return f; };
const catalogue = (w: CoreWorld) => ({ definitions: w.definitions, capabilities });

const open = (w: CoreWorld, text: string) => {
  const f = of(w); w.refusal = null;
  try {
    f.loaded = load(text, catalogue(w), { ...(f.current !== undefined && { current: f.current }), ...(f.migrations && { migrations: f.migrations as Migrations }) });
    w.editor = openEditor(f.loaded.canvas);
  } catch (e) { if (!(e instanceof Refused)) throw e; w.refusal = e.message; }
};

When('I save the canvas', function (this: CoreWorld) { const f = of(this); f.before = structuredClone(this.editor.current); f.saved = save(this.editor.current, catalogue(this)); });
When('I open what I saved', function (this: CoreWorld) { open(this, JSON.stringify(of(this).saved)); });
When('I open this file:', function (this: CoreWorld, text: string) { open(this, text); });
When('I try to open this file:', function (this: CoreWorld, text: string) { open(this, text); });
When('I try to open a file that says {string}', function (this: CoreWorld, text: string) { open(this, text); });

Given('this cistem writes format {int}', function (this: CoreWorld, current: number) { of(this).current = current; of(this).migrations ??= {}; });
Given('format {int} renamed a shape\'s {string} to {string}', function (this: CoreWorld, to: number, was: string, now: string) {
  (of(this).migrations ??= {})[to - 1] = file => ({ ...file, shapes: (file.shapes as Record<string, unknown>[]).map(({ [was]: value, ...rest }) => ({ ...rest, [now]: value })) });
});
Given('the kind of shape {string} is now at version {int}', function (this: CoreWorld, id: string, version: number) {
  this.definitions = { ...this.definitions, [id]: { ...this.definitions[id], version } };
});

Then('the canvas is exactly as it was when I saved it', function (this: CoreWorld) { assert.deepEqual(this.editor.current, of(this).before); });
Then('the file says it is format {int}', function (this: CoreWorld, n: number) { assert.equal(of(this).saved?.formatVersion, n); });
Then('the file lists the kinds {string}', function (this: CoreWorld, kinds: string) {
  assert.deepEqual(Object.entries(of(this).saved?.kinds ?? {}).map(([id, v]) => `${id} ${v}`).sort(), kinds.split(', ').sort());
});
Then('the file holds no history', function (this: CoreWorld) { const f = of(this).saved as unknown as Record<string, unknown>; assert.equal(f.past, undefined); assert.equal(f.future, undefined); });
Then('the file is refused because {string}', function (this: CoreWorld, why: string) { assert.equal(this.refusal, why); });
Then('I am told {string}', function (this: CoreWorld, note: string) { const notes = of(this).loaded?.notes ?? []; assert.ok(notes.includes(note), `told: ${notes.join('; ') || 'nothing'}`); });
Then('I am told nothing', function (this: CoreWorld) { assert.deepEqual(of(this).loaded?.notes, []); });
Then('{string} still has its {string} of {int}', function (this: CoreWorld, name: string, field: string, value: number) { assert.equal((this.shape(name) as unknown as Record<string, unknown>)[field], value); });
Then('what I save still has {string} set to {string}', function (this: CoreWorld, field: string, value: string) {
  assert.equal((save(this.editor.current, catalogue(this)) as unknown as Record<string, unknown>)[field], value);
});
Then('the canvas is of the kind {string}', function (this: CoreWorld, kind: string) { assert.equal(this.editor.current.kind, kind); });
