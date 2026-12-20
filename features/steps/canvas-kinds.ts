import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { openEditor } from '../../src/core/editor';
import { Refused, setEndLabel, setNotes } from '../../src/core/edits';
import { emptyCanvas, type ConnectorShape, type PropertyDefinition, type Shape } from '../../src/core/model';
import { adapterFor, catalogueOf, categoryOf, lineFrom, offered, takesPart, type Adapter, type CanvasKind } from '../../src/core/kind';
import { propertyValue } from '../../src/core/properties';
import { capabilities } from '../../src/capabilities';
import { plainShapes } from '../../src/shapes/plain';
import { kinds } from '../../src/kinds';
import type { CoreWorld } from './world';
import { kind as shapeKind } from './kinds';

/** "tables: text, rows: number" as property definitions. */
const properties = (text: string): PropertyDefinition[] => text.split(',').map(p => p.trim()).filter(Boolean).map(p => {
  const [name, type] = p.split(':').map(t => t.trim());
  return { name, type, many: false, fields: [] };
});
/** "Data: postgres, kafka" as a category. */
const category = (text: string) => { const [name, list] = text.split(':'); return { name: name.trim(), definitions: list.split(',').map(d => d.trim()).filter(Boolean) }; };

const kindOf = (w: CoreWorld, id: string): CanvasKind => { const k = w.kinds[id]; if (!k) throw new Error(`the scenario has no kind of canvas called "${id}"`); return k; };
/** The scenario's kind's adapter for a definition, made when first asked for. */
const adapter = (w: CoreWorld, id: string, of: string): Adapter => {
  const k = kindOf(w, id);
  let a = adapterFor(k, of);
  if (!a) k.adapters.push(a = { of });
  return a;
};
/** The one kind of canvas the scenario made up. */
const only = (w: CoreWorld): CanvasKind => { const all = Object.values(w.kinds); assert.equal(all.length, 1, 'the scenario should have one kind of canvas'); return all[0]; };
const catalogue = (w: CoreWorld, id: string) => catalogueOf(kindOf(w, id), w.definitions, capabilities);
const refusal = (w: CoreWorld): string | null => { try { catalogue(w, only(w).id); return null; } catch (e) { if (!(e instanceof Refused)) throw e; return e.message; } };

Given('a kind of shape {string} with the properties {string}', function (this: CoreWorld, id: string, list: string) {
  this.definitions = { ...this.definitions, [id]: shapeKind(id, { properties: properties(list) }) };
});
Given('a kind of shape {string} that is a line', function (this: CoreWorld, id: string) { this.definitions = { ...this.definitions, [id]: { ...this.definitions.arrow, id } }; });
Given('a kind of canvas {string} that lists {string} and {string}', function (this: CoreWorld, id: string, a: string, b: string) {
  this.kinds[id] = { id, name: id, categories: [category(a), category(b)], adapters: [] };
});
Given('an empty {string} canvas', function (this: CoreWorld, kind: string) { this.editor = openEditor(emptyCanvas('canvas', kind)); });

const adds = function (this: CoreWorld, id: string, of: string, list: string) { const a = adapter(this, id, of); a.adds = [...(a.adds ?? []), ...properties(list)]; };
Given('on a {string} canvas {string} also has {string}', adds);
const starts = function (this: CoreWorld, id: string, name: string, of: string, value: string) { const a = adapter(this, id, of); a.changes = { ...a.changes, [name]: { defaultValue: value } }; };
Given('on a {string} canvas the {string} of {string} starts as {string}', starts);
Given('on a {string} canvas {string} can contain other shapes', function (this: CoreWorld, id: string, of: string) { adapter(this, id, of).overrides = { canContain: true }; });
Given('on a {string} canvas {string} carries load as a {string}', function (this: CoreWorld, id: string, of: string, how: string) { adapter(this, id, of).behaviour = { carries: how }; });

Given('on a {string} canvas {string} is joined with {string}', function (this: CoreWorld, id: string, of: string, line: string) { adapter(this, id, of).joinsWith = line; });
Then('on a {string} canvas a line drawn out of {string} is a(n) {string}', function (this: CoreWorld, id: string, of: string, line: string) {
  assert.equal(lineFrom(kindOf(this, id), catalogue(this, id).definitions, of), line);
});

Then('there are {int} shapes on the canvas', function (this: CoreWorld, n: number) { assert.equal(this.editor.current.shapes.length, n); });
Then('{string} is listed under {string}', function (this: CoreWorld, definition: string, heading: string) { assert.equal(categoryOf(only(this), definition), heading); });
Then('{string} is not listed', function (this: CoreWorld, definition: string) { assert.equal(categoryOf(only(this), definition), undefined); });
Then('the kind of shape {string} still has the properties {string}', function (this: CoreWorld, id: string, list: string) {
  assert.deepEqual(this.definitions[id].properties.map(p => p.name), list.split(',').map(n => n.trim()));
});
Then('on a {string} canvas the {string} of a new {string} is {string}', function (this: CoreWorld, id: string, name: string, of: string, value: string) {
  const fresh: Shape = { id: 'new', definition: of, location: { x: 0, y: 0 }, size: { width: 10, height: 10 } };
  assert.equal(propertyValue(fresh, catalogue(this, id).definitions[of], name), value);
});
Then('the kind of shape {string} still has no default for {string}', function (this: CoreWorld, id: string, name: string) {
  assert.equal(this.definitions[id].properties.find(p => p.name === name)?.defaultValue, undefined);
});
Then('the kind is refused because {string}', function (this: CoreWorld, why: string) { assert.equal(refusal(this), why); });
Then('{string} takes part in {string}', function (this: CoreWorld, definition: string, id: string) { assert.equal(takesPart(kindOf(this, id), definition), true); });
Then('{string} is decoration in {string}', function (this: CoreWorld, definition: string, id: string) {
  const k = kindOf(this, id);
  assert.ok(categoryOf(k, definition), `${definition} is not listed`);
  assert.equal(takesPart(k, definition), false);
});

Then('the {string} kind lists every plain shape', function (this: CoreWorld, id: string) {
  assert.deepEqual(kinds[id].categories.flatMap(c => c.definitions).sort(), plainShapes.map(d => d.id).sort());
});
Then('the {string} kind has no adapters', function (this: CoreWorld, id: string) { assert.deepEqual(kinds[id].adapters, []); });

When('I write the notes {string} on {string}', function (this: CoreWorld, notes: string, name: string) { this.apply(setNotes(name, notes)); });
When('I write {string} at the start of {string} and {string} at its end', function (this: CoreWorld, start: string, name: string, end: string) {
  this.apply(setEndLabel(name, 'start', start)); this.apply(setEndLabel(name, 'end', end));
});
Then('{string} has the notes {string}', function (this: CoreWorld, name: string, notes: string) { assert.equal(this.shape(name).notes, notes); });
Then('{string} has no notes', function (this: CoreWorld, name: string) { assert.equal('notes' in this.shape(name), false); });
Then('{string} reads {string} at its start and {string} at its end', function (this: CoreWorld, name: string, start: string, end: string) {
  const l = this.shape(name) as ConnectorShape;
  assert.deepEqual([l.startLabel, l.endLabel], [start, end]);
});
When('I try to label the start of {string} {string}', function (this: CoreWorld, name: string, label: string) { this.attempt(setEndLabel(name, 'start', label)); });

const said = (k: CanvasKind) => offered(k).map(c => `${c.name}: ${c.definitions.join(', ')}`).join('; ');
Given('the {string} of {string} are hidden', function (this: CoreWorld, heading: string, id: string) {
  const c = kindOf(this, id).categories.find(c => c.name === heading); assert.ok(c, `no heading "${heading}"`); c.hidden = true;
});
Then('the palette of {string} offers {string}', function (this: CoreWorld, id: string, list: string) { assert.equal(said(kindOf(this, id)), list); });
Then('the {string} kind takes {string}', function (this: CoreWorld, id: string, list: string) {
  for (const definition of list.split(', ')) assert.ok(categoryOf(kinds[id], definition) && takesPart(kinds[id], definition), `${definition} takes part`);
});
Then('the palette of the {string} kind offers {string}', function (this: CoreWorld, id: string, list: string) { assert.equal(said(kinds[id]), list); });
Then('every shape the {string} kind offers has a line about it', function (this: CoreWorld, id: string) {
  const all = Object.fromEntries(plainShapes.map(d => [d.id, d]));
  const silent = offered(kinds[id]).flatMap(c => c.definitions).filter(d => !all[d]?.about);
  assert.deepEqual(silent, []);
});
