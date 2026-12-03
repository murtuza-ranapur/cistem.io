/**
 * A command: one kind of edit. Its definition is data plus one function: its name, the schema of its values,
 * and how it changes a canvas. Adding a command is adding one of these; nothing else changes.
 */
import type * as z from 'zod';
import type { Canvas, Connection, ConnectorShape, Point, Shape } from '../model';
import { isDraft, original } from 'immer';
import { isLine, shapeById, shapeIndex } from '../model';
import type { LineEnd } from '../geometry';

export interface Edit {
  command: string;
  /** The shape the edit is about. For "add" it is the NEW shape's id, chosen by whoever makes the edit, so
   *  the browser and the server end up with the same id. */
  shapeId?: string;
  values: Record<string, unknown>;
}

/** An edit that cannot be applied. The message is written for a person. */
export class Refused extends Error {}

export interface Command<V = unknown> {
  name: string;
  /** What `shapeId` is: an existing shape, the id of a new one, or not used. */
  about: 'shape' | 'new shape' | 'nothing';
  /** What a person would call it: "move a shape". */
  does: string;
  values: z.ZodType<V>;
  /** Changes the canvas it is given (a draft: the Editor keeps the previous version untouched). */
  apply(canvas: Canvas, values: V, edit: Edit): void;
}

/** Keeps each command's values typed by its own schema. */
export const command = <V>(c: Command<V>): Command<V> => c;

/**
 * The canvas as it was before this edit began. A command reads from it (looking things up in an Immer draft
 * makes a proxy of every shape it touches, which is slow on a big canvas) and writes to the draft.
 */
export const before = (canvas: Canvas): Canvas => isDraft(canvas) ? original(canvas) as Canvas : canvas;

/** The shape an edit is about, ready to be changed: found in the canvas as it was, changed in the draft. */
export const target = (canvas: Canvas, edit: Edit): Shape => {
  const at = edit.shapeId === undefined ? undefined : shapeIndex(before(canvas)).position.get(edit.shapeId);
  const shape = at !== undefined && canvas.shapes[at]?.id === edit.shapeId ? canvas.shapes[at]
    : edit.shapeId === undefined ? undefined : shapeById(canvas, edit.shapeId);   // added in this same edit
  if (!shape) throw new Refused(`there is no shape called "${edit.shapeId}"`);
  return shape;
};

/** A shape that stands for another shows that shape's label, logo and properties, so they cannot be changed here. */
export const own = (canvas: Canvas, edit: Edit, what: string): Shape => {
  const shape = target(canvas, edit);
  if (shape.reference) throw new Refused(`"${shape.id}" stands for "${shape.reference.shapeId}", so its ${what} changed there`);
  return shape;
};

export const line = (canvas: Canvas, edit: Edit): ConnectorShape => {
  const shape = target(canvas, edit);
  if (!isLine(shape)) throw new Refused(`"${shape.id}" is not a line`);
  return shape;
};

/** One end of a line, as an edit gives it: a connection (it names a shape) or a place. */
export type LineEndValue = Connection | Point;
const isConnection = (v: LineEndValue): v is Connection => 'shape' in v;

export function setEnd(line: ConnectorShape, which: LineEnd, to: LineEndValue | undefined): void {
  delete line[which]; delete line[`${which}Location`];
  if (!to) return;                                           // left with neither: the rules refuse it
  if (isConnection(to)) line[which] = { shape: to.shape, ...(to.surface !== undefined && { surface: to.surface }), ...(to.position !== undefined && { position: to.position }) };
  else line[`${which}Location`] = { x: to.x, y: to.y };
}
