/**
 * Properties: a kind of shape says which properties it has (the schema); each shape holds its own values.
 *
 * The core does not know what "json" or "avro" means. It knows a property's type by name only, and asks a
 * Capability for the schema its values must fit. Capabilities live in src/capabilities; adding one adds a type every
 * kind of shape can use.
 */
import * as z from 'zod';
import type { Styles } from './style';
import type { Definitions, Project, PropertyDefinition, Shape, ShapeDefinition, Canvas } from './model';

/** The part of a capability the core needs. (Its editor is the app's business.) */
export interface Capability {
  type: string;
  /** What a value of this type is, for a sentence: "a number", "text". */
  called: string;
  /** What a value of this type must look like. Also exported as JSON Schema, so the server checks the same. */
  schema: z.ZodType;
  /**
   * How a value of this type reads as lines of words, where it is said in full on a shape. A type without it is
   * said as it is written. (Markdown: a line for each paragraph and list item, with what is bold, code or a link.)
   */
  lines?(value: unknown): SaidLine[];
}
/** Some words said one way: plain, or bold, slanted, code, a link, or standing for something not drawn (a table). */
export interface SaidRun { text: string; bold?: boolean; italic?: boolean; code?: boolean; link?: boolean; quiet?: boolean }
/** One line of what a value says. `lead` is what it starts with (a bullet, a number, a tick box); when the line wraps, the rest lines up after it. */
export interface SaidLine { lead?: string; runs: SaidRun[] }
/** Whether two runs are said the same way, whatever their words. */
export function sameLook(a: SaidRun, b: SaidRun): boolean {
  return !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.code === !!b.code && !!a.link === !!b.link && !!a.quiet === !!b.quiet;
}

/** The runs with neighbours that look the same joined into one, and empty ones left out. */
export function joinedRuns(runs: SaidRun[]): SaidRun[] {
  const joined: SaidRun[] = [];
  for (const run of runs) {
    const last = joined.at(-1);
    if (run.text === '') continue;
    if (last && sameLook(last, run)) last.text += run.text;
    else joined.push({ ...run });
  }
  return joined;
}

/** Whether a line says anything. */
export function hasWords(line: { runs: SaidRun[] }): boolean {
  return line.runs.some(run => run.text.trim() !== '');
}
export type Capabilities = Readonly<Record<string, Capability>>;

/** Everything an edit is checked against: the kinds of shape, and the types their properties can have. */
export interface Catalogue {
  definitions: Definitions;
  capabilities: Capabilities;
  /** The style sets and types. Without them style is not checked. */
  styles?: Styles;
  /** The saved canvases, for the rules about references between them. Without it those rules are not checked. */
  project?: Project;
  /** Rules of the canvas's kind, checked after the core's own: each returns what is wrong, as sentences. */
  rules?: KindRule[];
}
export type KindRule = (canvas: Canvas, catalogue: Catalogue) => string[];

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
    return capability && !capability.schema.safeParse(value).success ? [`${where} must be ${capability.called}`] : [];
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [`${where} must have named parts`];
  return Object.entries(value).flatMap(([part, inner]) => {
    const field = property.fields.find(f => f.name === part);
    return field ? brokenValue(field, inner, `"${part}" in ${where}`, capabilities) : [`${where} has no part called "${part}"`];
  });
}

/** What is wrong with a kind's schema, as sentences: a type nobody provides, a name used twice, a bad default. */
/** The properties of a kind of shape that are offered as fields, in the order a panel shows them: a tick box after the rest. */
export function fieldsOf(definition: ShapeDefinition | undefined, only?: (p: PropertyDefinition) => boolean): PropertyDefinition[] {
  const fields = (definition?.properties ?? []).filter(p => p.label !== undefined && (!only || only(p)));
  return [...fields.filter(p => p.type !== 'yes-no'), ...fields.filter(p => p.type === 'yes-no')];
}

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
      if (p.options && (p.type !== 'text' || p.many)) broken.push(`${where} has options but is not one piece of text`);
      if (p.optionLabels && !p.options) broken.push(`${where} names options it does not have`);
      if ((p.min !== undefined || p.max !== undefined || p.step !== undefined) && p.type !== 'number') broken.push(`${where} has limits but is not a number`);
      if (p.min !== undefined && p.max !== undefined && p.min > p.max) broken.push(`${where} has a least value above its most`);
      if (p.label !== undefined && (p.type === GROUP || p.many)) broken.push(`${where} is offered as a field but is not one value`);
    }
    return broken;
  };
  return check(definition.properties, '');
}

/**
 * The schema of a kind's property values, built from its property definitions and the capabilities: what a
 * shape of this kind may hold. Exported as JSON Schema, it tells Claude's tools what each property takes.
 */
export function propertiesSchema(definition: ShapeDefinition, capabilities: Capabilities): z.ZodType {
  const one = (p: PropertyDefinition): z.ZodType => {
    const value = p.type === GROUP ? z.strictObject(Object.fromEntries(p.fields.map(f => [f.name, one(f).optional()]))) : capabilities[p.type]?.schema ?? z.unknown();
    return p.many ? z.array(value) : value;
  };
  return z.strictObject(Object.fromEntries(definition.properties.map(p => [p.name, one(p).optional()])));
}

const article = (name: string) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`;
