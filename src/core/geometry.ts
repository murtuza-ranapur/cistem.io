/**
 * Where things are, worked out from what is stored. Nothing here is saved: a line attached to a box has no
 * coordinates of its own, so its end is found by looking at the box each time.
 *
 * Boxes are a shape's stored location and size for now. When outlines arrive this will use the drawn box.
 */
import { shapeById, type Canvas, type Connection, type ConnectorShape, type Point, type Shape } from './model';

export type LineEnd = 'start' | 'end';

/** The point on a shape that a connection names. */
export function attachPoint(shape: Shape, c: Connection): Point {
  const { x, y } = shape.location, { width, height } = shape.size;
  switch (c.surface) {
    case 'left': return { x, y: y + height * c.position };
    case 'right': return { x: x + width, y: y + height * c.position };
    case 'top': return { x: x + width * c.position, y };
    case 'bottom': return { x: x + width * c.position, y: y + height };
  }
}

/** Where one end of a line is: on the shape it is attached to, or at its own free place. */
export function endPoint(canvas: Canvas, line: ConnectorShape, which: LineEnd): Point | undefined {
  const connection = which === 'start' ? line.start : line.end;
  if (!connection) return which === 'start' ? line.startLocation : line.endLocation;
  const shape = shapeById(canvas, connection.shape);
  return shape && attachPoint(shape, connection);
}

/** The line as drawn: its start, its bend points, its end. */
export function linePoints(canvas: Canvas, line: ConnectorShape): Point[] {
  const start = endPoint(canvas, line, 'start'), end = endPoint(canvas, line, 'end');
  return [...(start ? [start] : []), ...line.bends, ...(end ? [end] : [])];
}
