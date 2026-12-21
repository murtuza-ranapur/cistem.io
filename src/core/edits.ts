/**
 * Edits: the only way a canvas changes.
 *
 * An Edit is a small record, not code: a command's name, the shape it is about and its values. That is what
 * lets the same edit come from the mouse, from Claude or over the network. Each command is defined in
 * src/core/commands: its name, the schema of its values and how it changes a canvas. An edit whose values
 * don't fit its command's schema is refused before anything happens.
 */
import * as z from 'zod';
import type { Canvas, Connection, Point, Shape, Size } from './model';
import type { LineEnd } from './geometry';
import { commands } from './commands';
import { Refused, type Edit, type LineEndValue } from './commands/command';
import { problem } from './schema';
import type { Layer } from './commands/shapes';

export { Refused, type Edit, type LineEndValue, type Layer };

export function applyEdit(canvas: Canvas, edit: Edit): void {
  const command = commands[edit.command];
  if (!command) throw new Refused(`"${edit.command}" is not a command`);
  const values = command.values.safeParse(edit.values ?? {});
  if (!values.success) throw new Refused(`the "${edit.command}" edit: ${problem(values.error)}`);
  command.apply(canvas, values.data, edit);
}

/** Every command as JSON Schema, by name: for the server and for Claude's tools, which check edits the same way. */
export function commandSchemas(): Record<string, { does: string; about: string; values: unknown }> {
  return Object.fromEntries(Object.values(commands).map(c => [c.name, { does: c.does, about: c.about, values: z.toJSONSchema(c.values, { io: 'input' }) }]));
}

// The edits, as plain records. The UI and tests build edits with these instead of spelling the records out.
export const add = (shapeId: string, definition: string, location: Point, more: { size?: Size; label?: string; parent?: string; properties?: Record<string, unknown> } = {}): Edit => ({ command: 'add', shapeId, values: { definition, location, ...more } });
/** Put copied shapes on the canvas, whole: on top, or after the shape `after` (and what is inside it) in the list. */
export const insert = (shapes: Shape[], after?: string, before?: string): Edit => ({ command: 'insert', values: { shapes, ...(after !== undefined && { after }), ...(before !== undefined && { before }) } });
/** Move a shape, with its group and what is inside it; `alone` leaves the rest of its group where it is. */
export const move = (shapeId: string, dx: number, dy: number, alone = false): Edit => ({ command: 'move', shapeId, values: alone ? { dx, dy, alone } : { dx, dy } });
export const resize = (shapeId: string, width: number, height: number, at?: Point): Edit => ({ command: 'resize', shapeId, values: { width, height, ...(at && { x: at.x, y: at.y }) } });
/** Delete a shape. What is inside it is kept and moves up one level, unless `withContents` asks for it to go too. */
export const remove = (shapeId: string, withContents = false): Edit => ({ command: 'delete', shapeId, values: withContents ? { withContents } : {} });
export const putInside = (shapeId: string, parent: string): Edit => ({ command: 'setParent', shapeId, values: { parent } });
export const takeOut = (shapeId: string): Edit => ({ command: 'setParent', shapeId, values: { parent: null } });
export const group = (shapeIds: string[], groupId: string): Edit => ({ command: 'group', values: { shapeIds, groupId } });
export const ungroup = (groupId: string): Edit => ({ command: 'ungroup', values: { groupId } });
export const reorder = (shapeId: string, to: Layer): Edit => ({ command: 'reorder', shapeId, values: { to } });
/** Put a shape, with what is inside it, somewhere else in the order: just before a shape, or after a shape and what is inside it. */
export const place = (shapeId: string, where: { before: string } | { after: string }): Edit => ({ command: 'place', shapeId, values: { ...where } });
export const connect = (shapeId: string, definition: string, start: LineEndValue | undefined, end: LineEndValue | undefined, more: { bends?: Point[]; label?: string } = {}): Edit => ({ command: 'connect', shapeId, values: { definition, start, end, ...more } });
export const attach = (shapeId: string, which: LineEnd, to: Connection): Edit => ({ command: 'setEnd', shapeId, values: { which, to } });
export const free = (shapeId: string, which: LineEnd, at: Point): Edit => ({ command: 'setEnd', shapeId, values: { which, to: at } });
export const bend = (shapeId: string, bends: Point[]): Edit => ({ command: 'setBends', shapeId, values: { bends } });
export const setProperty = (shapeId: string, name: string, value: unknown): Edit => ({ command: 'setProperty', shapeId, values: { name, value } });
export const clearProperty = (shapeId: string, name: string): Edit => ({ command: 'setProperty', shapeId, values: { name, value: null } });
export const setLabel = (shapeId: string, label: string): Edit => ({ command: 'setLabel', shapeId, values: { label } });
export const setNotes = (shapeId: string, notes: string): Edit => ({ command: 'setNotes', shapeId, values: { notes } });
export const setEndLabel = (shapeId: string, which: LineEnd, label: string): Edit => ({ command: 'setEndLabel', shapeId, values: { which, label } });
export const setLogo = (shapeId: string, logo: string | null): Edit => ({ command: 'setLogo', shapeId, values: { logo } });
/** Change some of a shape's style fields; null puts a field back to inheriting. */
export const setStyle = (shapeId: string, set: Record<string, unknown>): Edit => ({ command: 'setStyle', shapeId, values: { set } });
/** Change some of the canvas's style: its background, or a default for every shape on it. */
export const setCanvasStyle = (set: Record<string, unknown>): Edit => ({ command: 'setCanvasStyle', values: { set } });
