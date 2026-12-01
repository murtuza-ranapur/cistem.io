/**
 * The core model: what a diagram IS, with nothing about how it is shown.
 *
 * No React and no browser in this folder: the same code checks and applies edits in the app, in tests and on a
 * server. The classes mirror the "Cistem Design" class diagram; each field arrives with the pull request that
 * gives it behaviour, so this file only holds what is used so far.
 */

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }

/** One KIND of shape (rectangle, Kafka topic, class box). Data, so a new kind needs no new code. */
export interface ShapeDefinition {
  id: string;
  /** Goes up when the definition changes, so a shape made against an older one can be told apart. */
  version: number;
  name: string;
  /** Whether other shapes can be put inside a shape of this kind (an environment, a frame). */
  canContain: boolean;
  /** Whether a line can be attached to a shape of this kind. A sticky note says no; so does a line. */
  connectable: boolean;
}

/** The kinds a canvas may use, by id. */
export type Definitions = Readonly<Record<string, ShapeDefinition>>;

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
  /** Shapes with the same groupId move together. One group per shape; a group is nothing more than this id. */
  groupId?: string;
}

export type Surface = 'left' | 'right' | 'top' | 'bottom';

/** Where a line's end is attached: a shape, one of its sides, and how far along that side (0 to 1). */
export interface Connection {
  shape: string;
  surface: Surface;
  position: number;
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
}

export const isLine = (shape: Shape): shape is ConnectorShape => 'bends' in shape;

export interface Canvas {
  id: string;
  /** Which shape of this model wrote the canvas. Not an undo version: those live in the Editor. */
  formatVersion: number;
  /** In drawing order: the last shape is on top. */
  shapes: Shape[];
}

export const FORMAT_VERSION = 1;

export const emptyCanvas = (id: string): Canvas => ({ id, formatVersion: FORMAT_VERSION, shapes: [] });

export const shapeById = (canvas: Canvas, id: string): Shape | undefined => canvas.shapes.find(s => s.id === id);

/** The shapes directly inside `id`. */
export const childrenOf = (canvas: Canvas, id: string): Shape[] => canvas.shapes.filter(s => s.parent === id);

/**
 * Everything inside `id`, at any depth. Safe on a canvas with a loop of containers: an edit is applied before
 * the rules refuse it, so this can be asked of a canvas that is about to be thrown away.
 */
export function insideOf(canvas: Canvas, id: string, seen = new Set([id])): Shape[] {
  return childrenOf(canvas, id).filter(child => !seen.has(child.id)).flatMap(child => { seen.add(child.id); return [child, ...insideOf(canvas, child.id, seen)]; });
}

/** The shapes that move when `id` moves: the shape, the rest of its group, and everything inside any of them. */
export function movesWith(canvas: Canvas, id: string): Shape[] {
  const shape = shapeById(canvas, id);
  if (!shape) return [];
  const together = shape.groupId === undefined ? [shape] : canvas.shapes.filter(s => s.groupId === shape.groupId);
  return [...new Set(together.flatMap(s => [s, ...insideOf(canvas, s.id)]))];
}
