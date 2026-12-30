import { isDraft } from 'immer';
import type { Style, StyleMap } from './style';
/**
 * The core model: what a diagram IS, with nothing about how it is shown.
 *
 * No React and no browser in this folder: the same code checks and applies edits in the app, in tests and on a
 * server. The classes mirror the "Cistem Design" class diagram; each field arrives with the pull request that
 * gives it behaviour, so this file only holds what is used so far.
 */

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }

/**
 * A position inside a shape, along one axis, that stays sensible when the shape is resized:
 *
 *     fraction × the shape's width or height  +  offset  +  offsetTimes × a property
 *
 * "10 in from the right edge" is fraction 1, offset -10. A corner the user can change is
 * offsetFrom "radius", with offsetTimes 1 on the near side and -1 on the far side.
 */
export interface Measure {
  fraction: number;
  /** A fixed distance, in canvas units. */
  offset: number;
  /** The name of a number property on the shape to add as well, or "short": the shorter of the shape's two sides. */
  offsetFrom?: string;
  /** How many times that property to add. 1 when left out; negative to come in from the far edge. */
  offsetTimes?: number;
}

/**
 * One step of an outline. `x`, `y` is where the step ends.
 * - move: start a new piece there (an outline can have several pieces: a cylinder's body and its rim)
 * - line: straight to there
 * - curve: to there, pulled by two control points, given in `controls` as x1, y1, x2, y2
 * - arc: to there along part of an ellipse whose radii are in `controls` as rx, ry. It always takes the
 *   short way round; `clockwise` says which side it bulges to. A half circle or more is two arcs.
 * - close: back to where the piece started
 */
export interface PathStep {
  kind: 'move' | 'line' | 'curve' | 'arc' | 'close';
  x: Measure;
  y: Measure;
  controls: Measure[];
  clockwise?: boolean;
  /** On a move, which starts a piece: the piece is filled a shade off the shape's fill (a cylinder's top), so it reads as 3D. */
  shade?: boolean;
}

export interface Path { steps: PathStep[] }

/** Where a shape's content (its label, or what a renderer draws) sits inside its outline: four Measures. */
export interface ContentArea { left: Measure; top: Measure; right: Measure; bottom: Measure }

/** A rectangle on the canvas. */
export interface Box { x: number; y: number; width: number; height: number }

/**
 * One property a kind of shape has: its name, and what sort of value it holds.
 * `type` names a capability (text, number, json…), which knows whether a value is acceptable and, in the app,
 * which editor to show. A property with `fields` is a group of named parts (an endpoint: method, path,
 * request, response); `many` makes it a list (a service's endpoints).
 */
export interface PropertyDefinition {
  name: string;
  type: string;
  many: boolean;
  /** What a shape has when it sets nothing itself. */
  defaultValue?: unknown;
  fields: PropertyDefinition[];
  /**
   * How the property is offered for editing, wherever a shape's properties are shown. A property with a `label`
   * is a field in the details panel of every canvas; one without is edited some other way (a class's members, a
   * database's tables) or not at all.
   */
  label?: string;
  /** The values text can take, for a property that is a choice; and what each is called, where that is not the value itself. */
  options?: string[];
  optionLabels?: Record<string, string>;
  /** What an empty text field shows as a hint. */
  placeholder?: string;
  /** The least and the most a number can be, and how far one step of its field goes. */
  min?: number;
  max?: number;
  step?: number;
  /** The field takes the whole width of the panel. */
  wide?: boolean;
  /**
   * How the property is said in a few words, where a shape is summed up (a chip on a component's card). A property
   * without it is not said. What sums a shape up reads this; it knows no property by name.
   */
  said?: Said;
}
/** How a property is said in a few words. */
export interface Said {
  /** What the value is called, shown beside it ("key", "userId"). Without one the value stands alone. */
  label?: string;
  /** A number is a count of these: one of them, and several ("partition", "partitions"). None of them is not said. */
  unit?: [one: string, many: string];
  /** A number from 0 to 1 is said as a percentage. */
  percent?: boolean;
  /** What a yes-no property says when it is on, and when it is off. */
  yes?: string; no?: string;
  /** What a value is called, where that is not the value itself ("web" is "Web"). */
  names?: Record<string, string>;
  /** Of a list: how each item is said, from its own fields. `keepEnd`: cut short, it keeps its end (a path). */
  each?: { label?: string; value: string; keepEnd?: boolean };
  /** Of a list: every item is said after the count. Otherwise an item is said only when it is the only one, in place of the count. */
  all?: boolean;
  /** Said in full, as a few lines of words under the shape's name, not as a chip (a component's description). */
  block?: boolean;
  /** Said only while another, yes-no, property of the shape is on (a queue's group means something only when it is FIFO). */
  when?: string;
  /** Said only while the canvas shows the load its shapes carry, and then before the rest. */
  underLoad?: boolean;
}
/** How a property is offered for editing: the part of its definition a panel reads. */
export type PropertyField = Pick<PropertyDefinition, 'label' | 'options' | 'optionLabels' | 'placeholder' | 'min' | 'max' | 'step' | 'wide'>;

/** One KIND of shape (rectangle, Kafka topic, class box). Data, so a new kind needs no new code. */
export interface ShapeDefinition {
  id: string;
  /** Goes up when the definition changes, so a shape made against an older one can be told apart. */
  version: number;
  name: string;
  /** What a shape of this kind looks like, as data. Empty for a kind that is not drawn from an outline (a line). */
  outline: Path;
  /** Where content sits inside the outline. A diamond's is the middle half; a frame's leaves room for its title. */
  contentArea: ContentArea;
  /** Whether other shapes can be put inside a shape of this kind (an environment, a frame). */
  canContain: boolean;
  /** Whether a line can be attached to a shape of this kind. A sticky note says no; so does a line. */
  connectable: boolean;
  /** Whether a shape of this kind can carry a logo, and the one it has until it is given its own. */
  canHaveLogo: boolean;
  defaultLogo?: string;
  /** The schema: which properties a shape of this kind has. The values are on each Shape. */
  properties: PropertyDefinition[];
  /**
   * The name of the drawing code that draws what's inside the outline (a picture), for the few kinds an outline
   * and a label can't describe. Whoever draws keeps the renderers; the core only carries the name.
   */
  renderer?: string;
  /** One line on what it is, for a palette and for search; and other words it is found by. */
  about?: string;
  aliases?: string[];
  /** How big a new one is. Without it, the usual box (see `newSize`). */
  size?: Size;
  /**
   * Its picture in a palette, as SVG path data in a 30 by 22 box, for a kind whose outline doesn't say what it is
   * (text, a line, a picture). Without it the picture is the outline itself, drawn small.
   */
  icon?: string;
  /** Shapes of this kind are lines: drawn from their ends and bends, not from an outline. */
  line?: boolean;
  /**
   * A line of this kind is a connection between two shapes (a call, a relation, a message): it cannot have a loose
   * end, so it goes when either of the shapes it joins does. A plain arrow is not one: it keeps its place.
   */
  connection?: boolean;
  /**
   * What it is like, by name ("delivers-asynchronously"). A converter that builds one diagram from another may
   * read these; it may never ask which blueprint a shape has.
   */
  traits?: string[];
  /**
   * The style fields this kind takes (the keys) and its own defaults (the values; null inherits from the canvas
   * and the app). A sticky note: every common field, the fill fields, and fillColor: 'amber'. See core/style.ts.
   */
  style?: StyleMap;
}

/** The kinds a canvas may use, by id. */
export type Definitions = Readonly<Record<string, ShapeDefinition>>;

/** What a referencing shape last saw of its target: enough to go on drawing it if the target cannot be found. */
export interface Seen {
  /** The target's kind, so its properties can still be read with the right schema. */
  definition: string;
  label?: string;
  logo?: string;
  properties?: Record<string, unknown>;
}

/**
 * A pointer from one shape to another, in the same canvas or a different one: a sequence participant that IS
 * the payments-api component of the system diagram. The label, logo and properties shown come from the target.
 */
export interface Reference {
  canvasId: string;
  shapeId: string;
  /** Kept up to date whenever the target is found; shown, with a "link missing" mark, when it is not. */
  lastSeen?: Seen;
}

/** One thing on a canvas. `location` and `size` are what the user chose; nothing overwrites them. */
export interface Shape {
  id: string;
  /** The id of its ShapeDefinition. Shapes name their kind; they don't carry it. */
  definition: string;
  /** Measured from the canvas's fixed zero point. May be negative: the canvas has no edge. */
  location: Point;
  size: Size;
  label?: string;
  /** The id of the shape this one is inside, if any. The container does not list its contents: they are looked up. */
  parent?: string;
  /** Values for this kind's properties, by name. Only what this shape sets itself: the rest come from the kind's defaults. */
  properties?: Record<string, unknown>;
  /** An image shown on the shape, where its kind allows one. */
  logo?: string;
  /** Set when this shape stands for another one. Its label, logo and properties then come from that shape. */
  reference?: Reference;
  /** Shapes with the same groupId move together. One group per shape; a group is nothing more than this id. */
  groupId?: string;
  /** Only the style fields set on this shape; the rest are inherited (see core/style.ts). Never from a reference. */
  style?: Style;
  /** Notes kept with the shape and not drawn on it (Markdown). A line is a shape, so it has them too. */
  notes?: string;
}

export type Surface = 'left' | 'right' | 'top' | 'bottom';

/** Where a line's end is attached: a shape, one of its sides, and how far along that side (0 to 1). */
export interface Connection {
  shape: string;
  /** The side it is on. Left out, the end floats: it goes on whichever side faces the rest of the line, each time the line is drawn. */
  surface?: Surface;
  /** How far along that side, 0 to 1. Left out, the middle. */
  position?: number;
}

/**
 * A line. It is a shape, so it has a label, can be grouped, deleted and put in a container like any other.
 * Each end is either attached (`start`, `end`) or free at a place on the canvas (`startLocation`,
 * `endLocation`): exactly one of the two, for each end. A line's own `location` and `size` are not used.
 */
export interface ConnectorShape extends Shape {
  start?: Connection;
  startLocation?: Point;
  end?: Connection;
  endLocation?: Point;
  /** Points the line passes through between its ends, in order. Only there when the user put them there. */
  bends: Point[];
  /** Text at each end, beside the `label` in the middle that every shape has: a relation's "1" and "0..*". */
  startLabel?: string;
  endLabel?: string;
}

export const isLine = (shape: Shape): shape is ConnectorShape => 'bends' in shape;

export interface Canvas {
  id: string;
  /** Which shape of this model wrote the canvas. Not an undo version: those live in the Editor. */
  formatVersion: number;
  /**
   * The id of its CanvasKind (core/kind.ts): what it accepts and what it adds. A canvas names its kind as a
   * shape names its definition; it doesn't carry it. "freeform" is the kind that adds nothing.
   */
  kind: string;
  /** The canvas's own style (its background) and defaults for its shapes; only what was set. */
  style?: Style;
  /** In drawing order: the last shape is on top. */
  shapes: Shape[];
}

/** How big a new shape of a kind is, when the kind doesn't say. */
export const USUAL_SIZE: Size = { width: 120, height: 60 };
export const newSize = (definition: ShapeDefinition): Size => definition.size ?? USUAL_SIZE;

export const FORMAT_VERSION = 4;

/** The kind of a canvas that says nothing else: free-form. */
export const FREEFORM = 'freeform';

export const emptyCanvas = (id: string, kind: string = FREEFORM): Canvas => ({ id, formatVersion: FORMAT_VERSION, kind, shapes: [] });

/**
 * A canvas's shapes looked up by id, by container and by group. Worked out once per version of a canvas and
 * remembered, so asking "what is inside this frame" in a loop over every shape doesn't scan the list each time.
 * A canvas being edited (an Immer draft) changes under our feet, so its index is never remembered.
 */
export interface ShapeIndex {
  byId: ReadonlyMap<string, Shape>;
  children: ReadonlyMap<string, Shape[]>;
  groups: ReadonlyMap<string, Shape[]>;
  /** Where each shape is in the list (the drawing order). */
  position: ReadonlyMap<string, number>;
}
const indexes = new WeakMap<readonly Shape[], ShapeIndex>();
export function shapeIndex(canvas: Canvas): ShapeIndex {
  const shapes = canvas.shapes, known = indexes.get(shapes);
  if (known) return known;
  const byId = new Map<string, Shape>(), children = new Map<string, Shape[]>(), groups = new Map<string, Shape[]>(), position = new Map<string, number>();
  const add = (map: Map<string, Shape[]>, key: string, s: Shape) => { const list = map.get(key); if (list) list.push(s); else map.set(key, [s]); };
  shapes.forEach((s, i) => {
    if (!byId.has(s.id)) { byId.set(s.id, s); position.set(s.id, i); }   // the first wins, as a search from the front would find
    if (s.parent !== undefined) add(children, s.parent, s);
    if (s.groupId !== undefined) add(groups, s.groupId, s);
  });
  const index = { byId, children, groups, position };
  if (!isDraft(shapes) && !isDraft(canvas)) indexes.set(shapes, index);
  return index;
}

export const shapeById = (canvas: Canvas, id: string): Shape | undefined => shapeIndex(canvas).byId.get(id);

/** The shapes directly inside `id`. */
export const childrenOf = (canvas: Canvas, id: string): Shape[] => shapeIndex(canvas).children.get(id) ?? [];

/**
 * Everything inside `id`, at any depth. Safe on a canvas with a loop of containers: an edit is applied before
 * the rules refuse it, so this can be asked of a canvas that is about to be thrown away.
 */
export function insideOf(canvas: Canvas, id: string): Shape[] {
  const { children } = shapeIndex(canvas), seen = new Set([id]), out: Shape[] = [];
  const walk = (at: string) => { for (const child of children.get(at) ?? []) if (!seen.has(child.id)) { seen.add(child.id); out.push(child); walk(child.id); } };
  walk(id);
  return out;
}

/** The shapes that move when `id` moves: the shape, the rest of its group, and everything inside any of them. */
export function movesWith(canvas: Canvas, id: string): Shape[] {
  const index = shapeIndex(canvas), shape = index.byId.get(id);
  if (!shape) return [];
  const together = shape.groupId === undefined ? [shape] : index.groups.get(shape.groupId) ?? [shape];
  return [...new Set(together.flatMap(s => [s, ...insideOf(canvas, s.id)]))];
}

/** Everything saved: a named set of canvases. An open canvas is edited as a working copy and saved back here. */
export interface Project {
  id: string;
  name: string;
  /** The last saved version of each canvas. References between canvases are followed through these. */
  canvases: Canvas[];
}
