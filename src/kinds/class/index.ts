/**
 * The class kind of canvas: classes with their fields and methods, and how they relate.
 * A class is known by its name, as in the code it describes, so its name is its id.
 */
import type { Definitions, PropertyDefinition, ShapeDefinition } from '../../core/model';
import { catalogueOf, type CanvasKind } from '../../core/kind';
import type { Catalogue, KindRule } from '../../core/properties';
import { capabilities } from '../../capabilities';
import { styles } from '../../styles';
import { arrow, plainShapes, roundedBox } from '../../shapes/plain';
import { inset } from '../../shapes/outline';
import { common, ends, fill, run } from '../../styles/fields';

const property = (name: string, type: string, defaultValue?: unknown): PropertyDefinition => ({ name, type, many: false, fields: [], ...(defaultValue !== undefined && { defaultValue }) });
const members = (name: string, more: PropertyDefinition[] = []): PropertyDefinition =>
  ({ name, type: 'group', many: true, fields: [property('vis', 'text'), property('name', 'text'), property('type', 'text'), ...more, property('static', 'yes-no'), property('abstract', 'yes-no')] });

export const classBox: ShapeDefinition = {
  ...roundedBox, id: 'class-box', version: 1, name: 'Class', renderer: 'class', contentArea: inset(0), about: 'A class, interface, enum or record, with its fields and methods', aliases: ['interface', 'enum', 'record', 'type', 'abstract'],
  properties: [property('radius', 'number', 8), property('kind', 'text', 'class'), property('stereo', 'text'), members('fields'), members('methods', [property('params', 'text')])], style: { ...common, ...fill },
};
/** extends, implements, has, uses, depends on: the `type` says which, and the kind draws its ends to match. */
export const relation: ShapeDefinition = {
  ...arrow, id: 'relation', version: 1, connection: true, name: 'Relation', about: 'How two classes relate: extends, implements, has, uses, depends on', aliases: ['extends', 'implements', 'has', 'uses', 'inherit', 'composition'],
  properties: [property('type', 'text', 'assoc')], style: { ...common, ...ends, ...run },
};

export const classShapes: ShapeDefinition[] = [classBox, relation];
export const classBlueprints: Definitions = Object.fromEntries([...plainShapes, ...classShapes].map(d => [d.id, d]));

export type ClassBehaviour = { type: true } | { relates: true };

/** How each type of relation is drawn: UML's ends and dashes. */
export const LOOK: Record<string, Record<string, unknown>> = {
  inherit: { endMarker: 'triangle' },
  implement: { endMarker: 'triangle', lineDash: 'dashed' },
  composition: { startMarker: 'filled-diamond', endMarker: 'none' },
  aggregation: { startMarker: 'diamond', endMarker: 'none' },
  assoc: { endMarker: 'open-arrow' },
  depend: { endMarker: 'open-arrow', lineDash: 'dashed' },
};
const IS_NAME = /^[A-Za-z_$][\w$]*$/;
/** A class is known by its name in the code it describes: a name is an identifier, and no two classes share one. */
const names: KindRule = canvas => {
  const broken: string[] = [], seen = new Set<string>();
  for (const s of canvas.shapes) {
    if (s.definition !== 'class-box') continue;
    const name = s.label ?? '';
    if (!IS_NAME.test(name)) broken.push('class names are letters, digits, _ and $ (no spaces)');
    else if (seen.has(name)) broken.push(`there is already a class ${name}`);
    seen.add(name);
  }
  return broken;
};

export const classes: CanvasKind<ClassBehaviour> = {
  id: 'class',
  name: 'Class',
  categories: [
    // offered as five tiles (class, interface, enum, record, abstract) by the class screen's own palette
    { name: 'Classes', definitions: ['class-box'], hidden: true },
    { name: 'Lines', definitions: ['relation'] },
    { name: 'Shapes', definitions: ['frame', 'text'] },
    { name: 'Notes', definitions: ['sticky'], hidden: true },
  ],
  adapters: [
    // a class written in the code view has no place until it is organised or dragged: said here, not guessed from 0, 0
    { of: 'class-box', adds: [property('unplaced', 'yes-no')], behaviour: { type: true } },
    { of: 'relation', behaviour: { relates: true }, look: shape => LOOK[String(shape.properties?.type ?? 'assoc')] ?? LOOK.assoc },
  ],
  rules: [names],
  onPaste(canvas, shapes) {
    const taken = new Set(canvas.shapes.filter(s => s.definition === 'class-box').map(s => s.label ?? ''));
    return shapes.map(s => {
      if (s.definition !== 'class-box' || !taken.has(s.label ?? '')) { if (s.definition === 'class-box') taken.add(s.label ?? ''); return s; }
      // OrderCopy, OrderCopy2…
      let name = s.label + 'Copy';
      for (let i = 2; taken.has(name); i++) name = s.label + 'Copy' + i;
      taken.add(name);
      return { ...s, label: name };
    });
  },
};
export const classCatalogue: Catalogue = catalogueOf(classes, classBlueprints, capabilities, styles);
