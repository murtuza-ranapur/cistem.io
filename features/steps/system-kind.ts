import { Given, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openEditor } from '../../src/core/editor';
import { emptyCanvas } from '../../src/core/model';
import { brokenRules } from '../../src/core/rules';
import { save } from '../../src/core/file';
import type { CanvasKind } from '../../src/core/kind';
import type { Carried } from '../../src/domain/engine';
import { compute } from '../../src/domain/engine';
import { fromFile } from '../../src/domain/document';
import type { Doc } from '../../src/domain/model';
import { system, systemBlueprints, type SystemBehaviour } from '../../src/kinds/system';
import { derive } from '../../src/kinds/system/derive';
import { toCanvas, toDoc } from '../../src/kinds/system/convert';
import { exampleDoc } from '../../test/example';
import type { CoreWorld } from './world';

/** The diagram a scenario turned into a canvas, to compare the canvas with. */
const diagrams = new WeakMap<CoreWorld, Doc>();
const worked = (w: CoreWorld): Carried => derive(w.editor.current, w.kinds.system as CanvasKind<SystemBehaviour>, w.catalogue);
const of = (w: CoreWorld, name: string) => { const r = worked(w).nodes[name]; assert.ok(r, `"${name}" carries no load`); return r; };
/** Without the keys that hold nothing: a record with `container: null` and one without say the same. */
const plain = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => v === null ? undefined : v));

const start = (w: CoreWorld, kind: CanvasKind<SystemBehaviour>) => { w.kinds = { ...w.kinds, system: kind }; w.definitions = { ...systemBlueprints }; w.editor = openEditor(emptyCanvas('canvas', 'system')); };
Given('a system canvas', function (this: CoreWorld) { start(this, system); });
Given('a system canvas where a(n) {string} is a store that takes {int} queries a second', function (this: CoreWorld, definition: string, qps: number) {
  start(this, {
    ...system,
    categories: [...system.categories, { name: 'More data', definitions: [definition] }],
    adapters: [...system.adapters, { of: definition, adds: [{ name: 'maxQps', type: 'number', many: false, fields: [], defaultValue: qps }], behaviour: { carries: 'store' } }],
  });
});
Given('the system diagram {string} as a canvas', function (this: CoreWorld, name: string) {
  const doc = name.endsWith('.json') ? fromFile(JSON.parse(readFileSync(new URL(`../../backend/src/test/resources/${name}`, import.meta.url), 'utf8')).file).doc : exampleDoc();
  diagrams.set(this, doc);
  start(this, system);
  this.editor = openEditor(toCanvas(doc, 'canvas'));
});

Then('the load on {string} is {int}', function (this: CoreWorld, name: string, load: number) { assert.equal(of(this, name).load, load); });
Then('{string} can take {int}', function (this: CoreWorld, name: string, cap: number) { assert.equal(of(this, name).cap, cap); });
Then('{string} is {string}', function (this: CoreWorld, name: string, status: string) { assert.equal(of(this, name).status, status); });
Then('the worst component is {string}', function (this: CoreWorld, name: string) { assert.equal(worked(this).verdict.node, name); });
Then('the call {string} carries {int}', function (this: CoreWorld, name: string, load: number) { assert.equal(worked(this).edges[name], load); });
Then('the call {string} takes {int} more to cross', function (this: CoreWorld, name: string, ms: number) { assert.equal(worked(this).crossings[name], ms); });
Then('{string} carries no load', function (this: CoreWorld, name: string) { this.shape(name); assert.equal(worked(this).nodes[name], undefined); });
Then('the file says nothing of {string}', function (this: CoreWorld, words: string) {
  const text = JSON.stringify(save(this.editor.current, this.catalogue));
  for (const word of words.split(',').map(w => w.trim())) assert.ok(!text.includes(`"${word}"`), `the file has "${word}"`);
});

Then('the canvas breaks no rule', function (this: CoreWorld) { assert.deepEqual(brokenRules(this.editor.current, this.catalogue), []); });
Then('the canvas reports {string}', function (this: CoreWorld, what: string) { const broken = brokenRules(this.editor.current, this.catalogue); assert.ok(broken.includes(what), `reported: ${broken.join('; ') || 'nothing'}`); });
Then('it works out the same load as the diagram does today', function (this: CoreWorld) {
  const today = compute(diagrams.get(this)!), here = worked(this);
  assert.deepEqual(here.nodes, today.nodes); assert.deepEqual(here.edges, today.edges); assert.deepEqual(here.crossings, today.crossings);
  assert.deepEqual({ ...here.verdict }, { ...today.verdict, node: today.verdict.node?.id ?? null });
});
Then('made a diagram again it is the same diagram', function (this: CoreWorld) { assert.deepEqual(plain(toDoc(this.editor.current)), plain(diagrams.get(this)!)); });
