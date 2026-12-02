/**
 * Properties: a kind of shape says which properties it has (the schema); each shape holds its own values.
 *
 * The core does not know what "json" or "avro" means. It knows a property's type by name only, and asks a
 * Capability whether a value is acceptable. Capabilities live in src/capabilities; adding one adds a type every
 * kind of shape can use.
 */
import type { Definitions, Project, PropertyDefinition, Shape, ShapeDefinition } from './model';

/** The part of a capability the core needs. (Its editor is the app's business.) */
export interface Capability {
  type: string;
  /** What a value of this type is, for a sentence: "a number", "text". */
  called: string;
  accepts(value: unknown): boolean;
}
export type Capabilities = Readonly<Record<string, Capability>>;

/** Everything an edit is checked against: the kinds of shape, and the types their properties can have. */
export interface Catalogue {
  definitions: Definitions;
  capabilities: Capabilities;
  /** The saved canvases, for the rules about references between them. Without it those rules are not checked. */
  project?: Project;
}

/** A group is the one type the core understands itself: a value with named parts. */
export const GROUP = 'group';

/** A shape's value for a property: its own, or the kind's default. */
export function propertyValue(shape: Shape, definition: ShapeDefinition | undefined, name: string): unknown {
  const own = shape.properties?.[name];
  return own !== undefined ? own : definition?.properties.find(p => p.name === name)?.defaultValue;
}

/** What is wrong with a shape's values, as sentences. */
export function brokenProperties(shape: Shape, definition: ShapeDefinition, capabilities: Capabilities): string[] {
  const broken: string[] = [];
  for (const [name, value] of Object.entries(shape.properties ?? {})) {
    const property = definition.properties.find(p => p.name === name);
    if (!property) broken.push(`${article(definition.name)} has no property called "${name}"`);
    else broken.push(...brokenValue(property, value, `"${name}" of "${shape.id}"`, capabilities));
  }
  return broken;
}

function brokenValue(property: PropertyDefinition, value: unknown, where: string, capabilities: Capabilities): string[] {
  if (!property.many) return brokenOne(property, value, where, capabilities);
  if (!Array.isArray(value)) return [`${where} must be a list`];
  return value.flatMap((item, i) => brokenOne(property, item, `item ${i + 1} of ${where}`, capabilities));
}

function brokenOne(property: PropertyDefinition, value: unknown, where: string, capabilities: Capabilities): string[] {
  if (property.type !== GROUP) {
    const capability = capabilities[property.type];
    return capability && !capability.accepts(value) ? [`${where} must be ${capability.called}`] : [];
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [`${where} must have named parts`];
  return Object.entries(value).flatMap(([part, inner]) => {
    const field = property.fields.find(f => f.name === part);
    return field ? brokenValue(field, inner, `"${part}" in ${where}`, capabilities) : [`${where} has no part called "${part}"`];
  });
}

/** What is wrong with a kind's schema, as sentences: a type nobody provides, a name used twice, a bad default. */
export function brokenSchema(definition: ShapeDefinition, capabilities: Capabilities): string[] {
  const check = (properties: PropertyDefinition[], inside: string): string[] => {
    const broken: string[] = [], names = new Set<string>();
    for (const p of properties) {
      const where = `property "${p.name}"${inside}`;
      if (names.has(p.name)) broken.push(`${where} is defined twice`);
      names.add(p.name);
      if (p.type === GROUP) { if (!p.fields.length) broken.push(`${where} is a group with no parts`); broken.push(...check(p.fields, ` in "${p.name}"`)); }
      else if (!capabilities[p.type]) broken.push(`${where} has the type "${p.type}", which is not a known type`);
      else if (p.fields.length) broken.push(`${where} has parts but is not a group`);
      if (p.defaultValue !== undefined) broken.push(...brokenValue(p, p.defaultValue, `the default of ${where}`, capabilities));
    }
    return broken;
  };
  return check(definition.properties, '');
}

const article = (name: string) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`;
