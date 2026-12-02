/** Steps for the schemas: raw edits, and what the commands and kinds export as JSON Schema. */
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import * as z from 'zod';
import { commandSchemas } from '../../src/core/edits';
import { propertiesSchema } from '../../src/core/properties';
import { capabilities } from '../../src/capabilities';
import type { CoreWorld } from './world';

type Json = { required?: string[]; properties?: Record<string, { enum?: string[]; type?: string }> };

When('I try the edit {string} on {string} with:', function (this: CoreWorld, command: string, shapeId: string, values: string) {
  this.attempt({ command, shapeId, values: JSON.parse(values) });
});

Then('every command has a JSON Schema for its values', function () {
  const all = commandSchemas();
  assert.ok(Object.keys(all).length >= 16, 'too few commands');
  for (const [name, c] of Object.entries(all)) assert.equal((c.values as { type?: string }).type, 'object', `${name} has no schema`);
});
Then('the JSON Schema of the {string} edit requires {string}', function (name: string, fields: string) {
  assert.deepEqual(((commandSchemas()[name].values as Json).required ?? []).sort(), fields.split(', ').sort());
});
Then('the JSON Schema of the {string} edit allows {string} to be {string}', function (name: string, field: string, choices: string) {
  assert.deepEqual((commandSchemas()[name].values as Json).properties?.[field]?.enum, choices.split(', '));
});
Then('the JSON Schema of the properties of {string} says {string} is a {string}', function (this: CoreWorld, kind: string, property: string, type: string) {
  const schema = z.toJSONSchema(propertiesSchema(this.definitions[kind], capabilities)) as Json;
  assert.equal(schema.properties?.[property]?.type, type);
});
