/**
 * Edits: the only way a canvas changes.
 *
 * An Edit is a small record, not code: a command's name, the shape it is about and its values. That is what
 * lets the same edit come from the mouse, from Claude or over the network. How a command changes a canvas
 * lives here, one function per command.
 */
import type { Canvas, Connection, ConnectorShape, Point, Reference, Shape, Size } from './model';
import { insideOf, isLine, movesWith, shapeById } from './model';
import { endPoint, type LineEnd } from './geometry';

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

/** A shape that stands for another shows that shape's label, logo and properties, so they cannot be changed here. */
const own = (canvas: Canvas, edit: Edit, what: string): Shape => {
  const shape = target(canvas, edit);
  if (shape.reference) throw new Refused(`"${shape.id}" stands for "${shape.reference.shapeId}", so its ${what} changed there`);
  return shape;
};

const line = (canvas: Canvas, edit: Edit): ConnectorShape => {
  const shape = target(canvas, edit);
  if (!isLine(shape)) throw new Refused(`"${shape.id}" is not a line`);
  return shape;
};

/** One end of a line, as an edit gives it: a connection (it names a shape) or a place. */
export type LineEndValue = Connection | Point;
const isConnection = (v: LineEndValue): v is Connection => 'shape' in v;

function setEnd(line: ConnectorShape, which: LineEnd, to: LineEndValue | undefined): void {
  delete line[which]; delete line[`${which}Location`];
  if (!to) return;                                           // left with neither: the rules refuse it
  if (isConnection(to)) line[which] = { shape: to.shape, surface: to.surface, position: to.position };
  else line[`${which}Location`] = { x: to.x, y: to.y };
}

const commands: Record<string, Apply> = {
  add(canvas, edit) {
    if (!edit.shapeId) throw new Refused('a new shape needs an id');
    const v = edit.values as { definition: string; location: Point; size?: Size; label?: string; parent?: string; properties?: Record<string, unknown> };
    canvas.shapes.push({
      id: edit.shapeId, definition: v.definition, location: { ...v.location }, size: v.size ? { ...v.size } : { width: 120, height: 60 },
      ...(v.label !== undefined && { label: v.label }), ...(v.parent !== undefined && { parent: v.parent }), ...(v.properties !== undefined && { properties: { ...v.properties } }),
    });
  },
  move(canvas, edit) {
    // Every location is measured from the canvas, so what is inside a moved shape has to move with it.
    // The rest of its group moves too.
    // `alone`: just this shape (and what is inside it), not the rest of its group: a member picked out of a group
    const shape = target(canvas, edit), by = edit.values as { dx: number; dy: number; alone?: boolean };
    const shift = (p: Point): Point => ({ x: p.x + by.dx, y: p.y + by.dy });
    const moved = new Set((by.alone ? [shape, ...insideOf(canvas, shape.id)] : movesWith(canvas, shape.id)).map(s => s.id));
    for (const s of canvas.shapes) {
      if (!isLine(s)) { if (moved.has(s.id)) s.location = shift(s.location); continue; }
      // A line that is moved takes its free ends and bends along; its attached ends stay on their shapes.
      // A line that is not moved, but whose two shapes both are, keeps its shape: its bends go with them.
      const carried = s.start !== undefined && s.end !== undefined && moved.has(s.start.shape) && moved.has(s.end.shape);
      if (moved.has(s.id) || carried) s.bends = s.bends.map(shift);
      if (moved.has(s.id)) {
        if (s.startLocation) s.startLocation = shift(s.startLocation);
        if (s.endLocation) s.endLocation = shift(s.endLocation);
      }
    }
  },
  /** Put a shape inside a container, or (parent: null) take it out. It stays where it is on the canvas. */
  setParent(canvas, edit) {
    const shape = target(canvas, edit), { parent } = edit.values as { parent: string | null };
    if (parent === null) { delete shape.parent; return; }
    shape.parent = parent;
    // A shape that was behind its new container comes forward (with what is inside it), or it would be hidden.
    const order = canvas.shapes.map(s => s.id);
    if (order.indexOf(shape.id) < order.indexOf(parent)) restack(canvas, shape.id, 'front');
  },
  /** Set one property of a shape. A value of null clears it, so the kind's default shows again. */
  setProperty(canvas, edit) {
    const shape = own(canvas, edit, 'properties are'), { name, value } = edit.values as { name: string; value: unknown };
    const properties = { ...shape.properties };
    if (value === null || value === undefined) delete properties[name]; else properties[name] = value;
    if (Object.keys(properties).length) shape.properties = properties; else delete shape.properties;
  },
  /** Give a shape its own logo, or (null) go back to its kind's. */
  setLogo(canvas, edit) {
    const shape = own(canvas, edit, 'logo is'), { logo } = edit.values as { logo: string | null };
    if (logo === null) delete shape.logo; else shape.logo = logo;
  },
  /** Point a shape at another one. Its own label, logo and properties are kept but not shown while it does. */
  setReference(canvas, edit) {
    const shape = target(canvas, edit), { reference } = edit.values as { reference: Reference };
    shape.reference = { canvasId: reference.canvasId, shapeId: reference.shapeId, ...(reference.lastSeen && { lastSeen: reference.lastSeen }) };
  },
  /**
   * Stop standing for another shape. The shape keeps what it last saw: the label and logo always, and the
   * properties when it is the same kind of shape as its target (another kind's properties would not fit it).
   */
  unlink(canvas, edit) {
    const shape = target(canvas, edit), last = shape.reference?.lastSeen;
    if (!shape.reference) throw new Refused(`"${shape.id}" does not stand for another shape`);
    delete shape.reference;
    if (!last) return;
    if (last.label !== undefined) shape.label = last.label; else delete shape.label;
    const { keepLogo } = edit.values as { keepLogo?: boolean };
    if (keepLogo && last.logo !== undefined) shape.logo = last.logo;
    if (last.definition === shape.definition) { if (last.properties) shape.properties = { ...last.properties }; else delete shape.properties; }
  },
  /** Give several shapes one group id, so they move together. A shape already in a group leaves it for this one. */
  group(canvas, edit) {
    const { shapeIds, groupId } = edit.values as { shapeIds: string[]; groupId: string };
    if (shapeIds.length < 2) throw new Refused('a group needs at least two shapes');
    for (const id of shapeIds) {
      const shape = shapeById(canvas, id);
      if (!shape) throw new Refused(`there is no shape called "${id}"`);
      shape.groupId = groupId;
    }
  },
  ungroup(canvas, edit) {
    const { groupId } = edit.values as { groupId: string };
    for (const s of canvas.shapes) if (s.groupId === groupId) delete s.groupId;
  },
  /** Change where a shape sits in the drawing order. What is inside it comes along, keeping its own order. */
  reorder(canvas, edit) {
    restack(canvas, target(canvas, edit).id, (edit.values as { to: Layer }).to);
  },
  /** Change a shape's label. An empty label removes it. */
  setLabel(canvas, edit) {
    const shape = own(canvas, edit, 'label is'), { label } = edit.values as { label: string };
    if (label === '') delete shape.label; else shape.label = label;
  },
  /**
   * Change a shape's size. Given `x` and `y` too, it also says where the shape now starts: resizing from the left
   * or top edge keeps the opposite edge still. Unlike a move, nothing else goes with it: not its group, and not
   * what is inside it.
   */
  resize(canvas, edit) {
    const shape = target(canvas, edit), to = edit.values as { width: number; height: number; x?: number; y?: number };
    shape.size = { width: to.width, height: to.height };
    if (to.x !== undefined && to.y !== undefined) shape.location = { x: to.x, y: to.y };
  },
  delete(canvas, edit) {
    const shape = target(canvas, edit), { withContents } = edit.values as { withContents?: boolean };
    const gone = new Set<Shape>([shape, ...(withContents ? insideOf(canvas, shape.id) : [])]);
    // A line that was attached to something deleted: it is deleted when that was its last attachment. Otherwise
    // it stays, and the freed end keeps the place where it touched the shape.
    for (const line of canvas.shapes) {
      if (!isLine(line) || gone.has(line)) continue;
      const freed = (['start', 'end'] as const).filter(which => { const c = line[which]; return c !== undefined && [...gone].some(g => g.id === c.shape); });
      if (!freed.length) continue;
      const places = freed.map(which => endPoint(canvas, line, which));
      freed.forEach((which, i) => { delete line[which]; line[`${which}Location`] = places[i]; });
      if (!line.start && !line.end) gone.add(line);
    }
    // What was inside a deleted container (and was not asked to go too) stays and moves up one level.
    for (const s of canvas.shapes) if (!gone.has(s) && s.parent === shape.id) { if (shape.parent === undefined) delete s.parent; else s.parent = shape.parent; }
    canvas.shapes = canvas.shapes.filter(s => !gone.has(s));
  },
  /** Draw a line. Each end is given either a connection or a place. */
  connect(canvas, edit) {
    if (!edit.shapeId) throw new Refused('a new line needs an id');
    const v = edit.values as { definition: string; start?: LineEndValue; end?: LineEndValue; bends?: Point[]; label?: string };
    const line: ConnectorShape = { id: edit.shapeId, definition: v.definition, location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, bends: (v.bends ?? []).map(p => ({ ...p })), ...(v.label !== undefined && { label: v.label }) };
    setEnd(line, 'start', v.start); setEnd(line, 'end', v.end);
    canvas.shapes.push(line);
  },
  /** Attach one end of a line to a shape, or free it at a place. */
  setEnd(canvas, edit) {
    const { which, to } = edit.values as { which: LineEnd; to: LineEndValue };
    setEnd(line(canvas, edit), which, to);
  },
  setBends(canvas, edit) {
    line(canvas, edit).bends = (edit.values as { bends: Point[] }).bends.map(p => ({ ...p }));
  },
};

export type Layer = 'front' | 'back' | 'forward' | 'backward';

/**
 * The list of shapes is the drawing order: the last one is on top. A shape moves through it as one block with
 * everything inside it, and never goes behind the container it is inside: "to the back" stops just above it.
 */
function restack(canvas: Canvas, id: string, to: Layer): void {
  const shape = shapeById(canvas, id)!;
  const block = new Set([shape, ...insideOf(canvas, id)]);
  const moving = canvas.shapes.filter(s => block.has(s)), rest = canvas.shapes.filter(s => !block.has(s));
  // where the block sits among the others now: after `at` of them
  const at = canvas.shapes.slice(0, canvas.shapes.indexOf(moving[0])).filter(s => !block.has(s)).length;
  const floor = shape.parent === undefined ? 0 : rest.findIndex(s => s.id === shape.parent) + 1;
  const index = { front: rest.length, back: floor, forward: Math.min(at + 1, rest.length), backward: Math.max(at - 1, floor) }[to];
  const next = [...rest.slice(0, index), ...moving, ...rest.slice(index)];
  if (next.some((s, i) => s !== canvas.shapes[i])) canvas.shapes = next;      // already there: leave the canvas untouched
}

export function applyEdit(canvas: Canvas, edit: Edit): void {
  const apply = commands[edit.command];
  if (!apply) throw new Refused(`"${edit.command}" is not a command`);
  apply(canvas, edit);
}

// The edits, as plain records. The UI and tests build edits with these instead of spelling the records out.
export const add = (shapeId: string, definition: string, location: Point, more: { size?: Size; label?: string; parent?: string; properties?: Record<string, unknown> } = {}): Edit => ({ command: 'add', shapeId, values: { definition, location, ...more } });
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
export const connect = (shapeId: string, definition: string, start: LineEndValue | undefined, end: LineEndValue | undefined, more: { bends?: Point[]; label?: string } = {}): Edit => ({ command: 'connect', shapeId, values: { definition, start, end, ...more } });
export const attach = (shapeId: string, which: LineEnd, to: Connection): Edit => ({ command: 'setEnd', shapeId, values: { which, to } });
export const free = (shapeId: string, which: LineEnd, at: Point): Edit => ({ command: 'setEnd', shapeId, values: { which, to: at } });
export const bend = (shapeId: string, bends: Point[]): Edit => ({ command: 'setBends', shapeId, values: { bends } });
export const setProperty = (shapeId: string, name: string, value: unknown): Edit => ({ command: 'setProperty', shapeId, values: { name, value } });
export const clearProperty = (shapeId: string, name: string): Edit => ({ command: 'setProperty', shapeId, values: { name, value: null } });
export const setLabel = (shapeId: string, label: string): Edit => ({ command: 'setLabel', shapeId, values: { label } });
export const setLogo = (shapeId: string, logo: string | null): Edit => ({ command: 'setLogo', shapeId, values: { logo } });
