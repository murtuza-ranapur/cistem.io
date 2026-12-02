/**
 * Where things are, worked out from what is stored. Nothing here is saved: a line attached to a box has no
 * coordinates of its own, so its end is found by looking at the box each time.
 *
 * Asked without a box finder it uses each shape's stored location and size, which is what edits do: an edit
 * must give the same result in the browser and on a server, and only the browser can measure text. Drawing
 * passes the drawn boxes instead (see box.ts).
 */
import { shapeById, type Box, type Canvas, type Connection, type ConnectorShape, type Point } from './model';

export type LineEnd = 'start' | 'end';

/** Finds a shape's box by id. Edits use the stored box; drawing uses the drawn one. */
export type BoxOf = (shapeId: string) => Box | undefined;

/** The point on a box that a connection names. */
export function attachPoint(box: Box, c: Connection): Point {
  const { x, y, width, height } = box;
  switch (c.surface) {
    case 'left': return { x, y: y + height * c.position };
    case 'right': return { x: x + width, y: y + height * c.position };
    case 'top': return { x: x + width * c.position, y };
    case 'bottom': return { x: x + width * c.position, y: y + height };
  }
}

const storedBoxOf = (canvas: Canvas): BoxOf => id => { const s = shapeById(canvas, id); return s && { ...s.location, ...s.size }; };

/** Where one end of a line is: on the shape it is attached to, or at its own free place. */
export function endPoint(canvas: Canvas, line: ConnectorShape, which: LineEnd, boxOf: BoxOf = storedBoxOf(canvas)): Point | undefined {
  const connection = which === 'start' ? line.start : line.end;
  if (!connection) return which === 'start' ? line.startLocation : line.endLocation;
  const box = boxOf(connection.shape);
  return box && attachPoint(box, connection);
}

/** The line as drawn: its start, its bend points, its end. */
export function linePoints(canvas: Canvas, line: ConnectorShape, boxOf: BoxOf = storedBoxOf(canvas)): Point[] {
  const start = endPoint(canvas, line, 'start', boxOf), end = endPoint(canvas, line, 'end', boxOf);
  return [...(start ? [start] : []), ...line.bends, ...(end ? [end] : [])];
}
