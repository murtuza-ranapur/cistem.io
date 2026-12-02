/**
 * How the app sees a free-form canvas: where each shape is drawn, and how big its label is.
 * Everything here is worked out from the document; nothing is stored.
 */
import { containerAt, drawnBoxes } from '../../core/box';
import { isLine, type Box as DrawnBox, type ConnectorShape, type Point, type Shape, type Surface } from '../../core/model';
import { linePoints } from '../../core/geometry';
import { catalogue, type FreeDoc } from '../../domain/freeform';
import { drawnCanvasStyle, drawnStyle, type Style } from '../../core/style';
import { fontOf, lineHeightOf } from './look';
import type { Box } from '../../store/viewport';

export const GRID = 8;
export const snap = (v: number) => Math.round(v / GRID) * GRID;
let pen: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
/** The core cannot measure text; the browser can. A label is one line for now, in its shape's font. */
export function measureLabel(shape: Shape, style: Style) {
  if (!shape.label) return { width: 0, height: 0 };
  const font = fontOf(style), key = font + '\u0000' + shape.label;
  let width = widths.get(key);
  if (width === undefined) {
    if (pen === undefined) pen = document.createElement('canvas').getContext('2d');
    if (pen) pen.font = font;
    width = Math.ceil(pen ? pen.measureText(shape.label).width : shape.label.length * 7.5);
    if (widths.size > 2000) widths.clear();
    widths.set(key, width);
  }
  return { width, height: lineHeightOf(style) };
}

const styles = catalogue.styles!;
/** What a shape is drawn with: its own style, its kind's, the canvas's, then the app's. */
export const styleOf = (doc: FreeDoc, shape: Shape): Style => drawnStyle(shape, doc, definitionOf(shape), styles);
export const canvasStyleOf = (doc: FreeDoc): Style => drawnCanvasStyle(doc, styles);

export const boxesOf = (doc: FreeDoc): Map<string, DrawnBox> => drawnBoxes(doc, catalogue, shape => measureLabel(shape, styleOf(doc, shape)));
export const definitionOf = (shape: Shape) => catalogue.definitions[shape.definition];
export const findShape = (doc: FreeDoc, id: string) => doc.shapes.find(s => s.id === id);

const asBox = (b: DrawnBox): Box => ({ x: b.x, y: b.y, w: b.width, h: b.height });
export const boxOfShape = (doc: FreeDoc, id: string): Box | null => { const b = boxesOf(doc).get(id); return b ? asBox(b) : null; };
/** The box around everything drawn. */
export function freeBounds(doc: FreeDoc): Box | null {
  const all = [...boxesOf(doc).values()];
  if (!all.length) return null;
  const x = Math.min(...all.map(b => b.x)), y = Math.min(...all.map(b => b.y));
  return { x, y, w: Math.max(...all.map(b => b.x + b.width)) - x, h: Math.max(...all.map(b => b.y + b.height)) - y };
}

/** The side of a box that faces a point. The box's proportions count, so a wide box is entered from above more often. */
export function sideFacing(box: DrawnBox, p: Point): Surface {
  const dx = (p.x - (box.x + box.width / 2)) / Math.max(box.width, 1), dy = (p.y - (box.y + box.height / 2)) / Math.max(box.height, 1);
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'top' : 'bottom');
}

/** The topmost shape under a point that a line can be attached to (not a line, and its kind allows it). */
export function connectableAt(doc: FreeDoc, p: Point, boxes = boxesOf(doc)): Shape | undefined {
  for (let i = doc.shapes.length - 1; i >= 0; i--) {
    const s = doc.shapes[i], b = boxes.get(s.id);
    if (isLine(s) || !b || !definitionOf(s)?.connectable) continue;
    if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return s;
  }
  return undefined;
}

/** A line as drawn, through the drawn boxes of the shapes it is attached to. */
export const pointsOf = (doc: FreeDoc, line: ConnectorShape, boxes = boxesOf(doc)) => linePoints(doc, line, id => boxes.get(id));

/** Halfway along a line, measured along its length: where its label goes. */
export function midpoint(points: Point[]): Point {
  if (points.length < 2) return points[0] ?? { x: 0, y: 0 };
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let left = lengths.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) { const t = lengths[i] ? left / lengths[i] : 0; return { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t }; }
    left -= lengths[i];
  }
  return points[0];
}

/**
 * The frame a shape would land in at a point: the deepest one there. `before` should be the boxes from before a
 * drag began (a frame grows to follow what is dragged inside it); `moving` can't be dropped into themselves.
 */
export const frameAt = (doc: FreeDoc, p: Point, before = boxesOf(doc), moving: ReadonlySet<string> = new Set()) =>
  containerAt(doc, catalogue, before, p, moving);
