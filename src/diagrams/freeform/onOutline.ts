/**
 * A line attached to a shape ends on the shape's outline.
 *
 * An attached end is on a side of its shape's box. For a rectangle that is the shape itself. For a triangle, a
 * cloud or a person it is not: the side of the box is empty air. So the end is carried on, square to the side
 * it is on, to where it first meets the outline. An end that is already on the outline stays where it is.
 */
import { pointsOnPath } from 'points-on-path';
import type { DrawnEnd } from '../../core/geometry';
import type { Box, Point, Shape, ShapeDefinition, Surface } from '../../core/model';
import { outlinePieces } from '../../core/outline';
import { distanceToRun } from '../../lib/rays';
import { oncePerObject, rememberedByName } from '../../lib/remember';

/** The way into a shape from each side of its box. */
const INWARD: Record<Surface, Point> = { left: { x: 1, y: 0 }, right: { x: -1, y: 0 }, top: { x: 0, y: 1 }, bottom: { x: 0, y: -1 } };

/** Curves are cut into straight pieces that stray from them by a quarter of a canvas unit at most. */
const CLOSE_ENOUGH = 0.25;
/** An end this near the outline is on it: nearer than can be seen, and nearer than the straight pieces are true to. */
const ON_IT = 0.5;

/** What was worked out for a kind of shape, by size and properties: a kind is the same object for as long as its canvas is open. */
const rememberedFor = oncePerObject((_: ShapeDefinition) => rememberedByName<Point[]>(500));

/** The corners of a shape's silhouette (the first piece of its outline), measured from the shape's own corner. */
const silhouette = (shape: Shape, definition: ShapeDefinition, { width, height }: Box): Point[] =>
  rememberedFor(definition)(`${width} ${height} ${JSON.stringify(shape.properties ?? {})}`, () => {
    const atCorner: Shape = { ...shape, location: { x: 0, y: 0 }, size: { width, height } };
    const [first = []] = pointsOnPath(outlinePieces(atCorner, definition)[0].d, CLOSE_ENOUGH);
    return first.map(([x, y]) => ({ x, y }));
  });

/** One end of a line, moved from the side of its shape's box onto the shape's outline. */
export function onOutline(end: DrawnEnd | undefined, shape: Shape | undefined, definition: ShapeDefinition | undefined, box: Box | undefined): DrawnEnd | undefined {
  if (!end?.side || !shape || !box || !definition?.outline.steps.length) return end;
  const start = { x: end.at.x - box.x, y: end.at.y - box.y }, heading = INWARD[end.side];
  const distance = distanceToRun(start, heading, silhouette(shape, definition, box));
  if (distance === undefined || distance < ON_IT) return end;
  return { ...end, at: { x: end.at.x + heading.x * distance, y: end.at.y + heading.y * distance } };
}
