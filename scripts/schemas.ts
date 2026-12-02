/**
 * Prints every schema as JSON Schema: the saved canvas, each command's values, and each property type.
 * For the Java server and Claude's tools, so they check files and edits exactly as the browser does.
 *
 *   bun scripts/schemas.ts > cistem.schema.json
 */
import * as z from 'zod';
import { canvas } from '../src/core/schema';
import { commandSchemas } from '../src/core/edits';
import { capabilities } from '../src/capabilities';

const out = {
  canvas: z.toJSONSchema(canvas),
  commands: commandSchemas(),
  propertyTypes: Object.fromEntries(Object.values(capabilities).map(c => [c.type, z.toJSONSchema(c.schema, { unrepresentable: 'any' })])),
};
console.log(JSON.stringify(out, null, 2));
