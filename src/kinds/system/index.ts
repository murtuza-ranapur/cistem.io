/**
 * The system kind of canvas: components that carry load, the calls between them, and the environments they live in.
 *
 * Everything a system canvas adds to a shape is here, as an adapter: its capacity fields, and how it behaves under
 * load. To make another shape take part in a system canvas, add an adapter for it; its blueprint does not change.
 */
import { isLine, type Definitions, type PropertyDefinition } from '../../core/model';
import { catalogueOf, type Adapter, type CanvasKind } from '../../core/kind';
import type { Catalogue, KindRule } from '../../core/properties';
import { WIDTH_MAX, WIDTH_MIN, type Behaviour } from '../../domain/model';
import { capabilities } from '../../capabilities';
import { styles } from '../../styles';
import { plainShapes } from '../../shapes/plain';
import { componentTypes, fieldOf, property, saidOf, systemShapes, type ComponentType } from './blueprints';

/** What a system canvas needs of a shape that takes part. One of these, by what the shape is there. */
export type SystemBehaviour =
  | { carries: Behaviour }    // a component: how it takes load and passes it on
  | { calls: true }           // a line along which one component calls another
  | { bounds: true }          // an environment: a call that crosses its edge takes longer
  | { joins: true };          // a line between two environments that says how long that crossing takes

const capability = (value: unknown, declared?: string) => declared === 'number' || typeof value === 'number' ? 'number' : declared === 'boolean' || typeof value === 'boolean' ? 'yes-no' : 'text';
/** The fields of a component type that are not part of what it is: its numbers under load. */
function loadFields(id: string, t: ComponentType, own: Set<string>): PropertyDefinition[] {
  const declared = new Map(t.fields.map(f => [f.key, f.type]));
  // in the order the type lists its fields: that is the order a panel shows them in
  const names = [...new Set([...declared.keys(), ...Object.keys(t.defaults)])].filter(k => k !== 'name' && !own.has(k));
  return names.map(k => ({ ...property(k, capability(t.defaults[k], declared.get(k)), t.defaults[k], fieldOf(t, k)), ...saidOf(id, k) }));
}
const blueprints: Definitions = Object.fromEntries([...plainShapes, ...systemShapes].map(d => [d.id, d]));

const componentProps = new Map<string, PropertyDefinition[]>();
/** Every property of a component type on a system canvas: what it is, then its numbers under load. */
export function componentProperties(id: string): PropertyDefinition[] {
  let all = componentProps.get(id);
  if (!all) {
    const own = blueprints[id]?.properties ?? [], t = componentTypes[id];
    all = t ? [...own, ...loadFields(id, t, new Set(own.map(p => p.name))), description] : own;
    componentProps.set(id, all);
  }
  return all;
}

const GROUPS = [...new Set(Object.values(componentTypes).map(t => t.group))];
const heading = (g: string) => g.charAt(0).toUpperCase() + g.slice(1);

/** One component calls another along one line: how often is a number on that line, not a second line. */
const oneCall: KindRule = canvas => {
  const broken: string[] = [], seen = new Set<string>(), name = (id: string) => canvas.shapes.find(s => s.id === id)?.label || id;
  for (const s of canvas.shapes) {
    if (s.definition !== 'call' || !isLine(s) || !s.start || !s.end) continue;
    const key = s.start.shape + '\u0000' + s.end.shape;
    if (seen.has(key)) broken.push(`${name(s.start.shape)} already calls ${name(s.end.shape)}`);
    seen.add(key);
  }
  return broken;
};

/**
 * What a component is for, in a few lines. It is true of every component on a system canvas, whatever its type, so
 * it is added here once. Its type (markdown) brings its editor; `said` puts it on the card, under the name.
 */
const description: PropertyDefinition = { ...property('description', 'markdown', undefined, { label: 'Description', wide: true, placeholder: 'What it is for…' }), said: { block: true } };

export const system: CanvasKind<SystemBehaviour> = {
  id: 'system',
  name: 'System',
  categories: [
    // offered by the system screen's own palette (a component of each type, an environment); a connection is drawn from a component
    ...GROUPS.map(g => ({ name: heading(g), definitions: Object.entries(componentTypes).filter(([, t]) => t.group === g).map(([id]) => id), hidden: true })),
    { name: 'Environments', definitions: ['environment'], hidden: true },
    { name: 'Lines', definitions: ['call', 'link'], hidden: true },
    { name: 'Shapes', definitions: ['frame', 'text', 'arrow'] },
    { name: 'Notes', definitions: ['sticky'], hidden: true },
  ],
  adapters: [
    ...Object.entries(componentTypes).map(([id, t]): Adapter<SystemBehaviour> => ({
      of: id,
      // a line drawn out of a component is one component calling another
      joinsWith: 'call',
      // whether its card is drawn compact or expanded is a choice made on this canvas
      adds: [...loadFields(id, t, new Set(blueprints[id].properties.map(p => p.name))), property('detail', 'text', 'compact'), description],
      behaviour: { carries: t.behaviour },
      // a card is as tall as what it shows; only its width is the user's
      handling: { resize: 'width', width: { min: WIDTH_MIN, max: WIDTH_MAX } },
    })),
    {
      of: 'call',
      adds: [property('calls', 'number', 1, { label: 'Calls per incoming request', min: 0, wide: true }), { name: 'endpoints', type: 'group', many: true, fields: [property('i', 'number'), property('calls', 'number')] }, property('showNotes', 'yes-no')],
      behaviour: { calls: true },
    },
    // an environment is as big as what is inside it
    { of: 'environment', behaviour: { bounds: true }, handling: { resize: 'none' } },
    { of: 'link', behaviour: { joins: true } },
  ],
  rules: [oneCall],
};

/** Every blueprint a system canvas can pick from, and what one is checked against. */
export { blueprints as systemBlueprints };
export const systemCatalogue: Catalogue = catalogueOf(system, blueprints, capabilities, styles);
