/**
 * Style: how a shape looks, as data.
 *
 * A style field is a name, a type and the app's default (fillColor: a colour, neutral). The fields live in the
 * catalogue; a field is for shapes or for the canvas itself (its background).
 *
 * A kind of shape has one style map: its keys are the fields it takes, its values its own defaults. A key with
 * no value (null) means "takes this field, and inherits it". So a sticky note's map has every common field and
 * the fill fields, with fillColor: 'amber'; a rectangle's has the same keys and no values.
 *
 * Shapes and the canvas store only what someone set. What a shape is drawn with is worked out field by field,
 * taking the first value found going up: the shape, its kind, the canvas, the app. The app's defaults are never
 * copied into a diagram, so changing one changes every diagram.
 */
import type { Canvas, Shape, ShapeDefinition } from './model';
import type { Capabilities } from './properties';

/** What someone set: field name → value. Absent means inherited. */
export type Style = Record<string, unknown>;
/** A kind's style map: the fields it takes; a value is its own default, null inherits. */
export type StyleMap = Record<string, unknown | null>;

export interface StyleField {
  name: string;
  /** Names a style type (a colour, a dash, a marker), which says what values the field takes. */
  type: string;
  /** What every diagram uses unless something lower down sets it. */
  appDefault: unknown;
  /** "shape": shapes take it (the canvas can set a default for them); "canvas": the canvas's own. */
  for: 'shape' | 'canvas';
  /** The fields it is shown with ("fill", "text"), wherever style is offered. */
  group?: string;
  /** It only matters while other fields have these values: how a hand-drawn shape is filled, while its look is sketch. */
  when?: Record<string, unknown>;
}

/** The style fields by name, and the types their values can have. */
export interface Styles {
  fields: Readonly<Record<string, StyleField>>;
  types: Capabilities;
}

/** The fields a kind of shape takes: the keys of its style map. */
export function styleFields(definition: ShapeDefinition | undefined, styles: Styles): StyleField[] {
  return Object.keys(definition?.style ?? {}).map(name => styles.fields[name]).filter((f): f is StyleField => !!f);
}

/** The canvas's own fields, and every shape field (the canvas can set a default for its shapes). */
export function canvasStyleFields(styles: Styles): StyleField[] {
  const all = Object.values(styles.fields);
  return [...all.filter(f => f.for === 'canvas'), ...all.filter(f => f.for === 'shape')];
}

/** A kind's own default for a field, if it gives one. */
const kindDefault = (definition: ShapeDefinition | undefined, name: string) => definition?.style?.[name] ?? undefined;

/** The full style a shape is drawn with: each of its fields from the shape, its kind, the canvas or the app. */
export function drawnStyle(shape: Shape, canvas: Canvas, definition: ShapeDefinition | undefined, styles: Styles): Style {
  const style: Style = {};
  for (const field of styleFields(definition, styles)) {
    style[field.name] = [shape.style?.[field.name], kindDefault(definition, field.name), canvas.style?.[field.name]].find(v => v !== undefined) ?? field.appDefault;
  }
  return style;
}

/** The canvas's own style (its background), from the canvas or the app. */
export function drawnCanvasStyle(canvas: Canvas, styles: Styles): Style {
  const style: Style = {};
  for (const f of Object.values(styles.fields)) if (f.for === 'canvas') style[f.name] = canvas.style?.[f.name] ?? f.appDefault;
  return style;
}

/** Where a shape's value for a field comes from: for the panel's "reset" and for tests. */
export function styleSource(shape: Shape, canvas: Canvas, definition: ShapeDefinition | undefined, name: string): 'shape' | 'kind' | 'canvas' | 'app' {
  if (shape.style?.[name] !== undefined) return 'shape';
  if (kindDefault(definition, name) !== undefined) return 'kind';
  if (canvas.style?.[name] !== undefined) return 'canvas';
  return 'app';
}

/** What is wrong with a style, as sentences: a field this thing doesn't take, or a value that doesn't fit. */
export function brokenStyle(style: Style | undefined, fields: StyleField[], whose: string, styles: Styles): string[] {
  const broken: string[] = [];
  for (const [name, value] of Object.entries(style ?? {})) {
    const field = fields.find(f => f.name === name);
    if (!field) { broken.push(`${whose} has no style "${name}"`); continue; }
    const type = styles.types[field.type];
    if (type && !type.schema.safeParse(value).success) broken.push(`the "${name}" of ${whose} must be ${type.called}`);
  }
  return broken;
}
