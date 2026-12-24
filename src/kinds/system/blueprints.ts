/**
 * The shapes a system canvas is made of: one per component type (from shared/component-types.json, the same list
 * the server reads), an environment, a call and a link between environments.
 *
 * A blueprint here says what the thing is wherever it is drawn: a Postgres has tables, a topic has partitions.
 * How it carries load is not here. That is what the system kind adds (see ./index.ts).
 */
import type { PropertyDefinition, PropertyField, Said, ShapeDefinition } from '../../core/model';
import { arrow, frame, rectangle } from '../../shapes/plain';
import { common, ends, fill, run } from '../../styles/fields';
import types from '../../../shared/component-types.json';
import { CONTAINER_KINDS, type Behaviour } from '../../domain/model';

export const property = (name: string, type: string, defaultValue?: unknown, field?: PropertyField): PropertyDefinition => ({ name, type, many: false, fields: [], ...(defaultValue !== undefined && { defaultValue }), ...field });
const many = (p: PropertyDefinition): PropertyDefinition => ({ ...p, many: true });

/**
 * How a component's properties are said on its card, by the property's name: a chip is for something decided
 * about the component (its key, its tables). The numbers the load model assumes stay off the card; the one that
 * explains a component's load bar is said while load is shown.
 */
const SAID: Record<string, Said> = {
  platforms: { names: { web: 'Web', app: 'App' } },
  endpoints: { unit: ['endpoint', 'endpoints'], each: { label: 'method', value: 'path', keepEnd: true } },
  tables: { unit: ['table', 'tables'], each: { value: 'name' }, all: true },
  partitions: { unit: ['partition', 'partitions'] },
  key: { label: 'key' },
  cluster: { label: 'cluster' },
  fifo: { yes: 'FIFO', no: 'standard' },
  eviction: { label: 'eviction' },
  instances: { unit: ['instance', 'instances'], underLoad: true },
  replicas: { unit: ['replica', 'replicas'], underLoad: true },
  hitRatio: { label: 'hits', percent: true, underLoad: true },
};
/** Where a type says one of them its own way. */
const SAID_BY: Record<string, Record<string, Said>> = {
  sqs: { key: { label: 'group', when: 'fifo' } },
  flink: { instances: { unit: ['slot', 'slots'], underLoad: true } },
  mongodb: { replicas: { unit: ['secondary', 'secondaries'], underLoad: true } },
};
/** How a property of a component type is said on its card, if it is. */
export const saidOf = (type: string, name: string): { said?: Said } => { const said = SAID_BY[type]?.[name] ?? SAID[name]; return said ? { said } : {}; };
const group = (name: string, fields: PropertyDefinition[]): PropertyDefinition => ({ name, type: 'group', many: false, fields });

/** A field of a component type as the shared file lists it: which value, what it is called, and what it can be. */
export interface TypeField { key: string; label: string; type: string; options?: string[]; min?: number; max?: number; step?: number; wide?: boolean }
export interface ComponentType { label: string; group: string; behaviour: Behaviour; detail: string | null; defaults: Record<string, unknown>; fields: TypeField[] }
/**
 * How a property of a component type is offered for editing, from the type's field of that name: its label, its
 * options, its limits. Every quantity in a system is zero or more, so a number with no least value has 0.
 */
export function fieldOf(t: ComponentType, name: string): PropertyField {
  const f = t.fields.find(x => x.key === name);
  if (!f) return {};
  return { label: f.label, ...(f.options && { options: f.options }), ...(f.type === 'number' && { min: f.min ?? 0 }), ...(f.max !== undefined && { max: f.max }), ...(f.step !== undefined && { step: f.step }), ...(f.wide && { wide: true }) };
}
export const componentTypes = (types as unknown as { types: Record<string, ComponentType> }).types;

const endpoint = group('endpoints', [property('method', 'text'), property('path', 'text'), many(group('headers', [property('k', 'text'), property('v', 'text')])), property('req', 'text'), property('res', 'text')]);
const column = group('columns', [property('name', 'text'), property('type', 'text'), property('pk', 'yes-no'), property('nullable', 'yes-no'), property('unique', 'yes-no'), property('references', 'text'), property('default', 'text'), property('index', 'yes-no')]);
const table = group('tables', [property('name', 'text'), many(column)]);
/** What a type holds besides its numbers, by the `detail` its type names. */
const DETAIL: Record<string, PropertyDefinition[]> = {
  endpoints: [many(endpoint)],
  tables: [many(table)],
  topic: [property('partitions', 'number'), property('schema', 'text'), property('key', 'text'), property('cluster', 'text')],
  message: [property('schema', 'text'), property('fifo', 'yes-no'), property('key', 'text')],
};
/** What a type is, beyond its detail. */
const OWN: Record<string, PropertyDefinition[]> = { entry: [many(property('platforms', 'text'))], service: [property('variant', 'text')] };

const withDefault = (p: PropertyDefinition, defaults: Record<string, unknown>): PropertyDefinition => p.name in defaults ? { ...p, defaultValue: defaults[p.name] } : p;
const component = (id: string, t: ComponentType): ShapeDefinition => ({
  // its card (its type, name, what it holds, the load it carries) is drawn by the "component" renderer
  ...rectangle, id, version: 1, name: t.label, about: `${t.label}: ${t.group}`, aliases: [], canHaveLogo: true, renderer: 'component',
  properties: [...(OWN[id] ?? []), ...(t.detail ? DETAIL[t.detail] : [])].map(p => ({ ...withDefault(p, t.defaults), ...fieldOf(t, p.name), ...saidOf(id, p.name) })),
  style: { ...common, ...fill },
  // what a converter may ask of it, without knowing which component it is
  ...(t.behaviour === 'async' && { traits: ['delivers-asynchronously'] }),
});

export const components: ShapeDefinition[] = Object.entries(componentTypes).map(([id, t]) => component(id, t));

/** A boundary components live in: a cloud, an account, a VPC. */
export const environment: ShapeDefinition = {
  // its frame (its name, kind and owner in a header strip) is drawn by the "environment" renderer
  ...frame, id: 'environment', version: 1, name: 'Environment', renderer: 'environment', about: 'A cloud, account, VPC, region, data centre or team', aliases: ['cloud', 'account', 'vpc', 'region', 'datacentre', 'team', 'boundary'],
  properties: [
    property('kind', 'text', undefined, { label: 'Kind', options: Object.keys(CONTAINER_KINDS), optionLabels: Object.fromEntries(Object.entries(CONTAINER_KINDS).map(([k, v]) => [k, v.label])) }),
    property('provider', 'text', undefined, { label: 'Provider', placeholder: 'aws · ibm · gcp · on-prem' }),
    property('owner', 'text', undefined, { label: 'Owner', placeholder: 'team or company' }),
    property('note', 'text', undefined, { label: 'Note', wide: true }),
  ],
};
const lineOf = (id: string, name: string, about: string, properties: PropertyDefinition[]): ShapeDefinition =>
  ({ ...arrow, id, version: 1, connection: true, name, about, aliases: [], properties, style: { ...common, ...ends, ...run } });
/** One component calling another. */
// drawn by the "call" renderer; it runs in one smooth sweep from card to card unless it is set to run another way
export const call: ShapeDefinition = { ...lineOf('call', 'Call', 'One component calling another', []), renderer: 'call', style: { ...common, ...ends, ...run, route: 'smooth' } };
/** How two environments reach each other: a peering, a VPN, the public internet. */
export const link = lineOf('link', 'Link', 'How two environments reach each other', [property('type', 'text'), property('latencyMs', 'number')]);

export const systemShapes: ShapeDefinition[] = [...components, environment, call, link];
