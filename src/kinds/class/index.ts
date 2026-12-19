/**
 * The class kind of canvas: classes with their fields and methods, and how they relate.
 * A class is known by its name, as in the code it describes, so its name is its id.
 */
import type { Definitions, PropertyDefinition, ShapeDefinition } from '../../core/model';
import { catalogueOf, type CanvasKind } from '../../core/kind';
import type { Catalogue } from '../../core/properties';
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
  ...arrow, id: 'relation', version: 1, name: 'Relation', about: 'How two classes relate: extends, implements, has, uses, depends on', aliases: ['extends', 'implements', 'has', 'uses', 'inherit', 'composition'],
  properties: [property('type', 'text', 'assoc')], style: { ...common, ...ends, ...run },
};

export const classShapes: ShapeDefinition[] = [classBox, relation];
export const classBlueprints: Definitions = Object.fromEntries([...plainShapes, ...classShapes].map(d => [d.id, d]));

export type ClassBehaviour = { type: true } | { relates: true };

export const classes: CanvasKind<ClassBehaviour> = {
  id: 'class',
  name: 'Class',
  categories: [
    { name: 'Classes', definitions: ['class-box', 'relation'] },
    { name: 'Notes and text', definitions: ['sticky', 'text', 'frame'], hidden: true },
  ],
  adapters: [
    // a class written in the code view has no place until it is organised or dragged: said here, not guessed from 0, 0
    { of: 'class-box', adds: [property('unplaced', 'yes-no')], behaviour: { type: true } },
    { of: 'relation', behaviour: { relates: true } }],
};
export const classCatalogue: Catalogue = catalogueOf(classes, classBlueprints, capabilities, styles);
