/** Steps for properties offered as fields (features/core/property-fields.feature). */
import assert from 'node:assert/strict';
import { Given, Then, type DataTable } from '@cucumber/cucumber';
import type { PropertyDefinition, ShapeDefinition } from '../../src/core/model';
import { fieldsOf } from '../../src/core/properties';
import { catalogueFor } from '../../src/kinds';
import type { CoreWorld } from './world';
import { kind } from './kinds';

const number = (text: string) => (text === '' ? undefined : Number(text));
Given('the kind of shape {string} with these fields:', function (this: CoreWorld, id: string, table: DataTable) {
  const properties: PropertyDefinition[] = table.hashes().map(row => ({
    name: row.name, type: row.type, many: false, fields: [],
    ...(row.label && { label: row.label }), ...(row.options && { options: row.options.split(', ') }),
    ...(number(row.min) !== undefined && { min: number(row.min) }), ...(number(row.max) !== undefined && { max: number(row.max) }),
  }));
  this.definitions = { ...this.definitions, [id]: kind(id, { properties }) };
});

const labels = (d: ShapeDefinition | undefined, only?: (p: PropertyDefinition) => boolean) => fieldsOf(d, only).map(p => p.label).join(', ');
const onSystem = (id: string) => catalogueFor({ kind: 'system' }).definitions[id];
function field(d: ShapeDefinition | undefined, label: string): PropertyDefinition {
  const p = fieldsOf(d).find(x => x.label === label);
  assert.ok(p, `no field called "${label}"`);
  return p;
}

Then('the fields of a(n) {string} are {string}', function (this: CoreWorld, id: string, list: string) { assert.equal(labels(this.definitions[id]), list); });
Then('the fields of a(n) {string} other than {string} are {string}', function (this: CoreWorld, id: string, without: string, list: string) {
  const out = new Set(without.split(', '));
  assert.equal(labels(this.definitions[id], p => !out.has(p.name)), list);
});
Then('{string} is not a field of a(n) {string}', function (this: CoreWorld, name: string, id: string) { assert.ok(!fieldsOf(this.definitions[id]).some(p => p.name === name)); });
Then('the field {string} of a(n) {string} is a number from {float}', function (this: CoreWorld, label: string, id: string, min: number) {
  const p = field(this.definitions[id], label); assert.equal(p.type, 'number'); assert.equal(p.min, min); assert.equal(p.max, undefined);
});
Then('the field {string} of a(n) {string} is a number from {float} to {float}', function (this: CoreWorld, label: string, id: string, min: number, max: number) {
  const p = field(this.definitions[id], label); assert.equal(p.type, 'number'); assert.equal(p.min, min); assert.equal(p.max, max);
});
Then('the field {string} of a(n) {string} is a choice of {string}', function (this: CoreWorld, label: string, id: string, options: string) { assert.equal(field(this.definitions[id], label).options?.join(', '), options); });
Then('the field {string} of a(n) {string} is a tick box', function (this: CoreWorld, label: string, id: string) { assert.equal(field(this.definitions[id], label).type, 'yes-no'); });

Then('on a system canvas the fields of a(n) {string} are {string}', function (id: string, list: string) { assert.equal(labels(onSystem(id)), list); });
Then('on a system canvas the field {string} of a(n) {string} is a number from {float}', function (label: string, id: string, min: number) { assert.equal(field(onSystem(id), label).min, min); });
Then('on a system canvas the choice {string} of a(n) {string} is shown as {string}', function (label: string, id: string, list: string) {
  const p = field(onSystem(id), label);
  assert.equal(p.options?.map(o => p.optionLabels?.[o] ?? o).join(', '), list);
});
Given('the options of {string} of {string} are named', function (this: CoreWorld, name: string, id: string) {
  const d = this.definitions[id];
  this.definitions = { ...this.definitions, [id]: { ...d, properties: d.properties.map(p => (p.name === name ? { ...p, optionLabels: { a: 'A' } } : p)) } };
});
