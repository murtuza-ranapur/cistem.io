/**
 * The drawn box: where a shape is actually drawn, and how big.
 *
 * A shape's stored location and size are what the user chose, and nothing overwrites them. What is drawn is
 * worked out from them: at least that big, and big enough for the content.
 *   - a plain shape's content is its label (or whatever its renderer shows)
 *   - a container's content is also the shapes inside it, so its box can start further left or higher
 *   - a line has no size of its own: its box is the one around its ends and bends
 *
 * How big a label is depends on fonts, which the core knows nothing about. Whoever draws supplies a Measurer.
 */
import { childrenOf, isLine, shapeIndex, type Box, type Canvas, type Measure, type Point, type Shape, type ShapeDefinition, type Size } from './model';
import type { Catalogue } from './properties';
import { measure } from './outline';
import { linePoints } from './geometry';

/** How big a shape's own content is: its label, or what its renderer draws. Children are not part of this. */
export type Measurer = (shape: Shape, definition: ShapeDefinition) => Size;

export const storedBox = (shape: Shape): Box => ({ ...shape.location, ...shape.size });

/** The size an axis must have for `content` to fit between two Measures of the content area. */
function needed(content: number, near: Measure, far: Measure, shape: Shape, definition: ShapeDefinition): number {
  if (content <= 0) return 0;
  const span = far.fraction - near.fraction;
  if (span <= 0) return 0;                                    // an area that never widens: nothing sensible to do
  // each Measure is a straight line in the size: fraction x size + a fixed part
  const fixed = (m: Measure) => measure(m, 0, shape, definition);
  return (content + fixed(near) - fixed(far)) / span;
}

/** The drawn box of every shape on a canvas, by id. Worked out together, because boxes depend on each other. */
export function drawnBoxes(canvas: Canvas, catalogue: Catalogue, measureContent: Measurer): Map<string, Box> {
  const boxes = new Map<string, Box>();
  const boxOf = (shape: Shape): Box => {
    const done = boxes.get(shape.id);
    if (done) return done;
    const definition = catalogue.definitions[shape.definition];
    let box = storedBox(shape);
    boxes.set(shape.id, box);                                  // so a loop of containers cannot recurse for ever
    if (definition) {
      const content = measureContent(shape, definition), area = definition.contentArea;
      box = { ...box, width: Math.max(box.width, needed(content.width, area.left, area.right, shape, definition)), height: Math.max(box.height, needed(content.height, area.top, area.bottom, shape, definition)) };
      // a container also has to cover what is inside it, with the content area's margins around them
      const inside = childrenOf(canvas, shape.id).filter(c => !isLine(c)).map(boxOf);
      if (inside.length) {
        const margin = { left: measure(area.left, box.width, shape, definition), top: measure(area.top, box.height, shape, definition),
          right: box.width - measure(area.right, box.width, shape, definition), bottom: box.height - measure(area.bottom, box.height, shape, definition) };
        const x0 = Math.min(box.x, ...inside.map(b => b.x - margin.left)), y0 = Math.min(box.y, ...inside.map(b => b.y - margin.top));
        const x1 = Math.max(box.x + box.width, ...inside.map(b => b.x + b.width + margin.right)), y1 = Math.max(box.y + box.height, ...inside.map(b => b.y + b.height + margin.bottom));
        box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
      }
    }
    boxes.set(shape.id, box);
    return box;
  };
  for (const s of canvas.shapes) if (!isLine(s)) boxOf(s);
  for (const s of canvas.shapes) if (isLine(s)) boxes.set(s.id, around(linePoints(canvas, s, id => boxes.get(id))));
  return boxes;
}

const around = (points: Point[]): Box => {
  if (!points.length) return { x: 0, y: 0, width: 0, height: 0 };
  const xs = points.map(p => p.x), ys = points.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};

const holds = (box: Box, p: Point) => p.x >= box.x && p.x <= box.x + box.width && p.y >= box.y && p.y <= box.y + box.height;

/**
 * The container a shape dropped at `point` would land in: the deepest one whose box holds the point.
 * `boxes` should be the drawn boxes from BEFORE the drag began. A container grows to cover what is inside it,
 * so judged against live boxes it would follow the dragged shape and nothing could ever be pulled out.
 * `moving` are the shapes being dragged (and what is inside them): a shape cannot be dropped into itself.
 */
export function containerAt(canvas: Canvas, catalogue: Catalogue, boxes: Map<string, Box>, point: Point, moving: ReadonlySet<string> = new Set()): Shape | undefined {
  const { byId } = shapeIndex(canvas);
  const depth = (s: Shape): number => { let d = 0; for (let at = s; at.parent !== undefined && d < canvas.shapes.length; d++) { const up = byId.get(at.parent); if (!up) break; at = up; } return d; };
  let best: Shape | undefined, bestDepth = -1;
  for (const s of canvas.shapes) {
    if (moving.has(s.id) || !catalogue.definitions[s.definition]?.canContain) continue;
    const box = boxes.get(s.id);
    if (!box || !holds(box, point)) continue;
    const d = depth(s);
    if (d >= bestDepth) { best = s; bestDepth = d; }           // deeper wins; at the same depth, the one in front
  }
  return best;
}
