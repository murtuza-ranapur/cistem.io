/**
 * Copying shapes and putting the copies on a canvas. The same for every kind of canvas: what is copied is a piece
 * of a canvas, in the form a canvas is saved in, and pasting it is one edit ("insert").
 *
 *   - `copied`: what goes with a selection. The shapes chosen, whole (their style, notes, logo, group), everything
 *     inside a chosen container, and every line that joins two of them.
 *   - `copies`: those shapes made ready for a canvas. Each gets a new id, and what pointed at an old id (what a
 *     shape is inside, a group, a line's ends) points at the new one. A line whose other end was not copied stays
 *     attached to the shape it was attached to when that shape is on this canvas; otherwise a plain line keeps a
 *     loose end where it was, and a connection, which cannot have one, is left out.
 */
import type { Canvas, ConnectorShape, Definitions, Point, Shape } from './model';
import { insideOf, isLine, shapeIndex } from './model';
import { endPoint } from './geometry';

/** What is put on the clipboard: a mark, the kind of canvas it came from, and the shapes. */
export const CLIP = 'cistem/shapes';
export interface Clip { [CLIP]: 2; kind: string; shapes: Shape[] }

/** The shapes that are copied when `ids` are selected, in the order they are on the canvas. */
export function copied(canvas: Canvas, ids: string[]): Shape[] {
  const index = shapeIndex(canvas), taken = new Set<string>();
  for (const id of ids) {
    if (!index.byId.has(id)) continue;
    taken.add(id);
    for (const inside of insideOf(canvas, id)) taken.add(inside.id);
  }
  // a line between two of them comes too, chosen or not
  for (const s of canvas.shapes) if (isLine(s) && s.start && s.end && taken.has(s.start.shape) && taken.has(s.end.shape)) taken.add(s.id);
  return canvas.shapes.filter(s => taken.has(s.id)).map(s => {
    if (!isLine(s)) return s;
    // where each attached end is now, kept beside it: used if the copy lands where that shape is not
    const line: ConnectorShape = { ...s };
    for (const which of ['start', 'end'] as const) if (line[which] && !taken.has(line[which]!.shape)) { const at = endPoint(canvas, s, which); if (at) line[`${which}Location`] = { x: at.x, y: at.y }; }
    return line;
  });
}

export interface Pasting {
  /** A new id, not on the canvas. */
  newId(): string;
  /** How far from where they were copied the copies go. */
  by: Point;
  /** The definitions the canvas takes. A shape of any other is left out. */
  definitions: Definitions;
  /**
   * What the copies that were inside nothing copied go inside. Not given: what they were inside, when that is on
   * this canvas. Given (null for nothing): that, whatever they were inside (a row pasted into a sequence lands
   * in the block the row before it is in).
   */
  inside?: string | null;
}

/**
 * Shapes to insert into `canvas` for the copied `shapes`, how many of them this canvas cannot take, and the id
 * each copied shape's copy was given (for a kind whose shapes name each other in their properties).
 */
export function copies(canvas: Canvas, shapes: Shape[], to: Pasting): { shapes: Shape[]; left: number; ids: Map<string, string> } {
  const here = shapeIndex(canvas).byId;
  const taken = shapes.filter(s => to.definitions[s.definition]);
  const ids = new Map(taken.map(s => [s.id, to.newId()]));
  // a group is copied as a group of its own, when more than one of it was copied
  const groups = new Map<string, string>(), members = new Map<string, number>();
  for (const s of taken) if (s.groupId !== undefined) members.set(s.groupId, (members.get(s.groupId) ?? 0) + 1);
  const moved = (p: Point): Point => ({ x: p.x + to.by.x, y: p.y + to.by.y });
  const out: Shape[] = [];
  for (const s of taken) {
    const { groupId, parent, ...rest } = s;
    const copy: Shape = { ...structuredClone(rest), id: ids.get(s.id)! };
    if (parent !== undefined && ids.has(parent)) copy.parent = ids.get(parent)!;
    else if (to.inside !== undefined) { if (to.inside !== null) copy.parent = to.inside; }
    else if (parent !== undefined && here.has(parent)) copy.parent = parent;
    if (groupId !== undefined && members.get(groupId)! > 1) { if (!groups.has(groupId)) groups.set(groupId, to.newId()); copy.groupId = groups.get(groupId)!; }
    if (!isLine(copy)) { copy.location = moved(copy.location); out.push(copy); continue; }
    const line = copy as ConnectorShape;
    let whole = true;
    for (const which of ['start', 'end'] as const) {
      const end = line[which], spare = line[`${which}Location`];
      if (!end) { if (spare) line[`${which}Location`] = moved(spare); continue; }
      if (ids.has(end.shape)) { line[which] = { ...end, shape: ids.get(end.shape)! }; delete line[`${which}Location`]; }
      else if (here.has(end.shape)) delete line[`${which}Location`];                    // still attached to the one that is here
      else if (spare && !to.definitions[line.definition]?.connection) { delete line[which]; line[`${which}Location`] = moved(spare); }
      else whole = false;
    }
    if (!whole) continue;
    line.bends = line.bends.map(moved);
    out.push(line);
  }
  return { shapes: out, left: shapes.length - out.length, ids };
}
