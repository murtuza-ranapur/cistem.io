/**
 * Where things are, worked out from what is stored. Nothing here is saved: a line attached to a box has no
 * coordinates of its own, so its end is found by looking at the box each time.
 *
 * Asked without a box finder it uses each shape's stored location and size, which is what edits do: an edit
 * must give the same result in the browser and on a server, and only the browser can measure text. Drawing
 * passes the drawn boxes instead (see box.ts).
 */
import { shapeById, type Box, type Canvas, type ConnectorShape, type Point, type Surface } from './model';

export type LineEnd = 'start' | 'end';

/** Finds a shape's box by id. Edits use the stored box; drawing uses the drawn one. */
export type BoxOf = (shapeId: string) => Box | undefined;

/** The point on a side of a box, `position` of the way along it (0 to 1). */
export function attachPoint(box: Box, surface: Surface, position = 0.5): Point {
  const { x, y, width, height } = box;
  switch (surface) {
    case 'left': return { x, y: y + height * position };
    case 'right': return { x: x + width, y: y + height * position };
    case 'top': return { x: x + width * position, y };
    case 'bottom': return { x: x + width * position, y: y + height };
  }
}

/** The side of a box that faces a point. The box's proportions count, so a wide box is entered from above more often. */
export function sideFacing(box: Box, p: Point): Surface {
  const dx = (p.x - (box.x + box.width / 2)) / Math.max(box.width, 1), dy = (p.y - (box.y + box.height / 2)) / Math.max(box.height, 1);
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'top' : 'bottom');
}

/**
 * The side of box `a` that faces box `b`, judged by the gap between them: across the wider gap. Asked the other
 * way round it gives the opposite side, so a line between two boxes leaves one and enters the other face to face.
 */
export function sideToward(a: Box, b: Box): Surface {
  const across = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width)), down = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  if (across >= down) return b.x + b.width / 2 >= a.x + a.width / 2 ? 'right' : 'left';
  return b.y + b.height / 2 >= a.y + a.height / 2 ? 'bottom' : 'top';
}

const storedBoxOf = (canvas: Canvas): BoxOf => id => { const s = shapeById(canvas, id); return s && { ...s.location, ...s.size }; };

/** One end of a line as it is drawn: where it is, and the side of its shape it is on (none, for a free end). */
export interface DrawnEnd { at: Point; side?: Surface }

/**
 * Where a line's two ends are drawn. A free end is at its own place. An attached end with a side is on that
 * side. An attached end without one floats: it goes on the side of its shape that faces the rest of the line,
 * which is the nearest bend if the line has any, or else the other end (its shape, or its place).
 */
export function lineEnds(canvas: Canvas, line: ConnectorShape, boxOf: BoxOf = storedBoxOf(canvas)): { start?: DrawnEnd; end?: DrawnEnd } {
  const box = { start: line.start && boxOf(line.start.shape), end: line.end && boxOf(line.end.shape) };
  const drawn = (which: LineEnd): DrawnEnd | undefined => {
    const c = line[which];
    if (!c) { const at = line[`${which}Location`]; return at && { at }; }
    const b = box[which];
    if (!b) return undefined;
    if (c.surface) return { at: attachPoint(b, c.surface, c.position), side: c.surface };
    const other: LineEnd = which === 'start' ? 'end' : 'start', oc = line[other], ob = box[other], place = line[`${other}Location`];
    const bend = which === 'start' ? line.bends[0] : line.bends[line.bends.length - 1];
    const side: Surface =
      bend ? sideFacing(b, bend)
      : oc && oc.shape === c.shape ? (which === 'start' ? 'top' : 'right')            // both ends on one shape: a loop from its top to its side
      : oc && ob ? (oc.surface ? sideFacing(b, attachPoint(ob, oc.surface, oc.position)) : sideToward(b, ob))
      : place ? sideFacing(b, place)
      : 'right';
    return { at: attachPoint(b, side, c.position), side };
  };
  return { start: drawn('start'), end: drawn('end') };
}

/** Where one end of a line is: on the shape it is attached to, or at its own free place. */
export function endPoint(canvas: Canvas, line: ConnectorShape, which: LineEnd, boxOf: BoxOf = storedBoxOf(canvas)): Point | undefined {
  return lineEnds(canvas, line, boxOf)[which]?.at;
}

/** The line as drawn: its start, its bend points, its end. */
export function linePoints(canvas: Canvas, line: ConnectorShape, boxOf: BoxOf = storedBoxOf(canvas)): Point[] {
  const { start, end } = lineEnds(canvas, line, boxOf);
  return [...(start ? [start.at] : []), ...line.bends, ...(end ? [end.at] : [])];
}
