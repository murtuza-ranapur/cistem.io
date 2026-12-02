/**
 * Style: how a shape looks, as data.
 *
 * A style field is a name, a type and the app's default (fill colour, a colour, neutral). Fields come in style
 * sets: "common" every shape has, "fill" for shapes with an inside, "line" for lines, "canvas" for the canvas
 * itself. A kind of shape names the sets it takes and may give defaults of its own (a sticky note is amber).
 *
 * Shapes and the canvas store only what someone set. What a shape is drawn with is worked out field by field,
 * taking the first value found going up: the shape, its kind, the canvas, the app. The app's defaults are never
 * copied into a diagram, so changing one changes every diagram. A new common field is one entry in a set.
 */
import type { Canvas, Shape, ShapeDefinition } from './model';
import type { Capabilities } from './properties';

/** What someone set: field name → value. Absent means inherited. */
export type Style = Record<string, unknown>;

export interface StyleField {
  name: string;
  /** Names a style type (a colour, a dash, a marker), which says what values the field takes. */
  type: string;
  /** What every diagram uses unless something lower down sets it. */
  appDefault: unknown;
}

export interface StyleSet {
  name: string;
  /** "every shape": every kind has these; "chosen": a kind takes them by naming the set; "canvas": the canvas's own. */
  appliesTo: 'every shape' | 'chosen' | 'canvas';
  fields: StyleField[];
}

/** The style sets, and the types their fields can have. */
export interface Styles {
  sets: Readonly<Record<string, StyleSet>>;
  types: Capabilities;
}

/** The fields a kind of shape takes: every shape's, then the sets it names. */
export function styleFields(definition: ShapeDefinition | undefined, styles: Styles): StyleField[] {
  return Object.values(styles.sets)
    .filter(set => set.appliesTo === 'every shape' || (set.appliesTo === 'chosen' && definition?.styleSets?.includes(set.name)))
    .flatMap(set => set.fields);
}

/** The canvas's own fields, and every shape field (the canvas can set a default for its shapes). */
export function canvasStyleFields(styles: Styles): StyleField[] {
  const own = Object.values(styles.sets).filter(s => s.appliesTo === 'canvas').flatMap(s => s.fields);
  const forShapes = Object.values(styles.sets).filter(s => s.appliesTo !== 'canvas').flatMap(s => s.fields);
  return [...own, ...forShapes];
}

/** The full style a shape is drawn with: each of its fields from the shape, its kind, the canvas or the app. */
export function drawnStyle(shape: Shape, canvas: Canvas, definition: ShapeDefinition | undefined, styles: Styles): Style {
  const style: Style = {};
  for (const field of styleFields(definition, styles)) {
    style[field.name] = [shape.style?.[field.name], definition?.defaultStyle?.[field.name], canvas.style?.[field.name]].find(v => v !== undefined) ?? field.appDefault;
  }
  return style;
}

/** The canvas's own style (its background), from the canvas or the app. */
export function drawnCanvasStyle(canvas: Canvas, styles: Styles): Style {
  const style: Style = {};
  for (const set of Object.values(styles.sets)) if (set.appliesTo === 'canvas') for (const f of set.fields) style[f.name] = canvas.style?.[f.name] ?? f.appDefault;
  return style;
}

/** Where a shape's value for a field comes from: for the panel's "reset" and for tests. */
export function styleSource(shape: Shape, canvas: Canvas, definition: ShapeDefinition | undefined, name: string): 'shape' | 'kind' | 'canvas' | 'app' {
  if (shape.style?.[name] !== undefined) return 'shape';
  if (definition?.defaultStyle?.[name] !== undefined) return 'kind';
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
