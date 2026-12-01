/**
 * Edits: the only way a canvas changes.
 *
 * An Edit is a small record, not code: a command's name, the shape it is about and its values. That is what
 * lets the same edit come from the mouse, from Claude or over the network. How a command changes a canvas
 * lives here, one function per command.
 */
import type { Canvas, Point, Size } from './model';
import { shapeById } from './model';

export interface Edit {
  command: string;
  /** The shape the edit is about. For "add" it is the NEW shape's id, chosen by whoever makes the edit, so
   *  the browser and the server end up with the same id. */
  shapeId?: string;
  values: Record<string, unknown>;
}

/** An edit that cannot be applied. The message is written for a person. */
export class Refused extends Error {}

/** Changes the canvas it is given (a draft: the Editor keeps the previous version untouched). */
type Apply = (canvas: Canvas, edit: Edit) => void;

const target = (canvas: Canvas, edit: Edit) => {
  const shape = edit.shapeId === undefined ? undefined : shapeById(canvas, edit.shapeId);
  if (!shape) throw new Refused(`there is no shape called "${edit.shapeId}"`);
  return shape;
};

const commands: Record<string, Apply> = {
  add(canvas, edit) {
    if (!edit.shapeId) throw new Refused('a new shape needs an id');
    const v = edit.values as { definition: string; location: Point; size?: Size; label?: string };
    canvas.shapes.push({ id: edit.shapeId, definition: v.definition, location: { ...v.location }, size: v.size ? { ...v.size } : { width: 120, height: 60 }, ...(v.label !== undefined && { label: v.label }) });
  },
  move(canvas, edit) {
    const shape = target(canvas, edit), by = edit.values as { dx: number; dy: number };
    shape.location = { x: shape.location.x + by.dx, y: shape.location.y + by.dy };
  },
  resize(canvas, edit) {
    const shape = target(canvas, edit), to = edit.values as { width: number; height: number };
    shape.size = { width: to.width, height: to.height };
  },
  delete(canvas, edit) {
    const shape = target(canvas, edit);
    canvas.shapes = canvas.shapes.filter(s => s !== shape);
  },
};

export function applyEdit(canvas: Canvas, edit: Edit): void {
  const apply = commands[edit.command];
  if (!apply) throw new Refused(`"${edit.command}" is not a command`);
  apply(canvas, edit);
}

// The edits, as plain records. The UI and tests build edits with these instead of spelling the records out.
export const add = (shapeId: string, definition: string, location: Point, more: { size?: Size; label?: string } = {}): Edit => ({ command: 'add', shapeId, values: { definition, location, ...more } });
export const move = (shapeId: string, dx: number, dy: number): Edit => ({ command: 'move', shapeId, values: { dx, dy } });
export const resize = (shapeId: string, width: number, height: number): Edit => ({ command: 'resize', shapeId, values: { width, height } });
export const remove = (shapeId: string): Edit => ({ command: 'delete', shapeId, values: {} });
