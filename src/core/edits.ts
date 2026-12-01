/**
 * Edits: the only way a canvas changes.
 *
 * An Edit is a small record, not code: a command's name, the shape it is about and its values. That is what
 * lets the same edit come from the mouse, from Claude or over the network. How a command changes a canvas
 * lives here, one function per command.
 */
import type { Canvas, Point, Size } from './model';
import { insideOf, shapeById } from './model';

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
    const v = edit.values as { definition: string; location: Point; size?: Size; label?: string; parent?: string };
    canvas.shapes.push({
      id: edit.shapeId, definition: v.definition, location: { ...v.location }, size: v.size ? { ...v.size } : { width: 120, height: 60 },
      ...(v.label !== undefined && { label: v.label }), ...(v.parent !== undefined && { parent: v.parent }),
    });
  },
  move(canvas, edit) {
    // Every location is measured from the canvas, so what is inside a moved shape has to move with it.
    const shape = target(canvas, edit), by = edit.values as { dx: number; dy: number };
    for (const s of [shape, ...insideOf(canvas, shape.id)]) s.location = { x: s.location.x + by.dx, y: s.location.y + by.dy };
  },
  /** Put a shape inside a container, or (parent: null) take it out. It stays where it is on the canvas. */
  setParent(canvas, edit) {
    const shape = target(canvas, edit), { parent } = edit.values as { parent: string | null };
    if (parent === null) delete shape.parent; else shape.parent = parent;
  },
  resize(canvas, edit) {
    const shape = target(canvas, edit), to = edit.values as { width: number; height: number };
    shape.size = { width: to.width, height: to.height };
  },
  delete(canvas, edit) {
    const shape = target(canvas, edit), { withContents } = edit.values as { withContents?: boolean };
    if (withContents) {
      const gone = new Set([shape, ...insideOf(canvas, shape.id)]);
      canvas.shapes = canvas.shapes.filter(s => !gone.has(s));
      return;
    }
    // Otherwise what was inside stays on the canvas and moves up one level, as deleting an environment does today.
    for (const s of canvas.shapes) if (s.parent === shape.id) { if (shape.parent === undefined) delete s.parent; else s.parent = shape.parent; }
    canvas.shapes = canvas.shapes.filter(s => s !== shape);
  },
};

export function applyEdit(canvas: Canvas, edit: Edit): void {
  const apply = commands[edit.command];
  if (!apply) throw new Refused(`"${edit.command}" is not a command`);
  apply(canvas, edit);
}

// The edits, as plain records. The UI and tests build edits with these instead of spelling the records out.
export const add = (shapeId: string, definition: string, location: Point, more: { size?: Size; label?: string; parent?: string } = {}): Edit => ({ command: 'add', shapeId, values: { definition, location, ...more } });
export const move = (shapeId: string, dx: number, dy: number): Edit => ({ command: 'move', shapeId, values: { dx, dy } });
export const resize = (shapeId: string, width: number, height: number): Edit => ({ command: 'resize', shapeId, values: { width, height } });
/** Delete a shape. What is inside it is kept and moves up one level, unless `withContents` asks for it to go too. */
export const remove = (shapeId: string, withContents = false): Edit => ({ command: 'delete', shapeId, values: withContents ? { withContents } : {} });
export const putInside = (shapeId: string, parent: string): Edit => ({ command: 'setParent', shapeId, values: { parent } });
export const takeOut = (shapeId: string): Edit => ({ command: 'setParent', shapeId, values: { parent: null } });
