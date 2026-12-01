import { Given, When, Then, type DataTable } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { setProperty, clearProperty } from '../../src/core/edits';
import { brokenSchema, propertyValue } from '../../src/core/properties';
import type { PropertyDefinition } from '../../src/core/model';
import { capabilities } from '../../src/capabilities';
import type { CoreWorld } from './world';

/** A cell of a table, as a value: 6 → a number, yes / no → true / false, anything else → text. Blank → nothing. */
const cell = (text: string | undefined): unknown => {
  if (text === undefined || text === '') return undefined;
  if (text === 'yes') return true;
  if (text === 'no') return false;
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text;
};
const fromRows = (table: DataTable): PropertyDefinition[] => table.hashes().map(row => {
  const fallback = cell(row.default);
  return { name: row.name, type: row.type, many: false, fields: [], ...(fallback !== undefined && { defaultValue: fallback }) };
});

Given('the kind of shape {string} with these properties:', function (this: CoreWorld, id: string, table: DataTable) {
  this.definitions = { ...this.definitions, [id]: { id, version: 1, name: id, outline: { steps: [] }, canContain: false, connectable: true, properties: fromRows(table) } };
});
Given('a(n) {string} also has a list of {string}, each with:', function (this: CoreWorld, id: string, name: string, table: DataTable) {
  const d = this.definitions[id];
  this.definitions = { ...this.definitions, [id]: { ...d, properties: [...d.properties, { name, type: 'group', many: true, fields: fromRows(table) }] } };
});
Given('a(n) {string} also has {string}, with these parts:', function (this: CoreWorld, id: string, name: string, table: DataTable) {
  const d = this.definitions[id];
  this.definitions = { ...this.definitions, [id]: { ...d, properties: [...d.properties, { name, type: 'group', many: false, fields: fromRows(table) }] } };
});

const value = (world: CoreWorld, name: string, shape: string) => { const s = world.shape(shape); return propertyValue(s, world.definitions[s.definition], name); };

When('I set the {string} of {string} to {int}', function (this: CoreWorld, name: string, shape: string, v: number) { this.apply(setProperty(shape, name, v)); });
When('I set the {string} of {string} to {string}', function (this: CoreWorld, name: string, shape: string, v: string) { this.apply(setProperty(shape, name, v)); });
When('I set the {string} of {string} to yes', function (this: CoreWorld, name: string, shape: string) { this.apply(setProperty(shape, name, true)); });
When('I set the {string} of {string} to:', function (this: CoreWorld, name: string, shape: string, doc: string) { this.apply(setProperty(shape, name, JSON.parse(doc))); });
When('I try to set the {string} of {string} to {int}', function (this: CoreWorld, name: string, shape: string, v: number) { this.attempt(setProperty(shape, name, v)); });
When('I try to set the {string} of {string} to {string}', function (this: CoreWorld, name: string, shape: string, v: string) { this.attempt(setProperty(shape, name, v)); });
When('I try to set the {string} of {string} to:', function (this: CoreWorld, name: string, shape: string, doc: string) { this.attempt(setProperty(shape, name, JSON.parse(doc))); });
When('I clear the {string} of {string}', function (this: CoreWorld, name: string, shape: string) { this.apply(clearProperty(shape, name)); });

Then('the {string} of {string} is {int}', function (this: CoreWorld, name: string, shape: string, v: number) { assert.equal(value(this, name, shape), v); });
Then('the {string} of {string} is {string}', function (this: CoreWorld, name: string, shape: string, v: string) { assert.equal(value(this, name, shape), v); });
Then('the {string} of {string} is yes', function (this: CoreWorld, name: string, shape: string) { assert.equal(value(this, name, shape), true); });
Then('the {string} of {string} is no', function (this: CoreWorld, name: string, shape: string) { assert.equal(value(this, name, shape), false); });
Then('the {string} of {string} is not set', function (this: CoreWorld, name: string, shape: string) { assert.equal(value(this, name, shape), undefined); });
Then('the {string} of {string} is:', function (this: CoreWorld, name: string, shape: string, doc: string) { assert.deepEqual(value(this, name, shape), JSON.parse(doc)); });
Then('{string} keeps no value of its own for {string}', function (this: CoreWorld, shape: string, name: string) { assert.equal(this.shape(shape).properties?.[name], undefined); });

Then('the kind of shape {string} has a sound schema', function (this: CoreWorld, id: string) { assert.deepEqual(brokenSchema(this.definitions[id], capabilities), []); });
Then('the schema of {string} is refused because {string}', function (this: CoreWorld, id: string, why: string) {
  const broken = brokenSchema(this.definitions[id], capabilities);
  assert.ok(broken.includes(why), `refused because: ${broken.join('; ') || 'nothing'}`);
});
