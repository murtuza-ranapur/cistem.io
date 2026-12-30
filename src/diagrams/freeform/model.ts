/**
 * How the app sees a free-form canvas: where each shape is drawn, and how big its label is.
 * Everything here is worked out from the document; nothing is stored.
 */
import { wrapWords } from '../../lib/wrap';
import { oncePerObject } from '../../lib/remember';
import { containerAt, drawnBoxes } from '../../core/box';
import { isLine, shapeIndex, type Box as DrawnBox, type ConnectorShape, type Point, type Shape, type ShapeDefinition } from '../../core/model';
import { lineEnds, type DrawnEnd } from '../../core/geometry';
import type { FreeDoc } from '../../domain/freeform';
import { catalogueFor, kindOf } from '../../kinds';
import { adapterFor, handlingOf, type Arranged } from '../../core/kind';
import { styles as allStyles } from '../../styles';
import { docOf } from '../shared';
import { lineRenderers, renderers } from './renderers';
import { kindViews } from './kindView';
import { onOutline } from './onOutline';
import { measure } from '../../core/outline';
import { drawnCanvasStyle, drawnStyle, type Style } from '../../core/style';
import { fontOf, lineHeightOf } from './look';
import type { Box } from '../../store/viewport';

export const GRID = 8;
export const snap = (v: number) => Math.round(v / GRID) * GRID;
let pen: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
// a font that arrives after text was measured in its stand-in (the hand-drawn ones): measure again from now on
if (typeof document !== 'undefined') document.fonts?.addEventListener?.('loadingdone', () => widths.clear());
/** How wide a piece of text is in a font: the core cannot measure text; the browser can. */
function textWidth(text: string, font: string): number {
  const key = font + '\u0000' + text;
  let width = widths.get(key);
  if (width === undefined) {
    if (pen === undefined) pen = document.createElement('canvas').getContext('2d');
    if (pen) pen.font = font;
    width = Math.ceil(pen ? pen.measureText(text).width : text.length * 7.5);
    if (widths.size > 4000) widths.clear();
    widths.set(key, width);
  }
  return width;
}

/** How wide a label may run before it wraps: its content area at the size the user chose. None for text, frames and lines. */
export function wrapWidth(shape: Shape, definition: ShapeDefinition | undefined): number | undefined {
  if (!definition || isLine(shape) || definition.canContain || definition.id === 'text') return undefined;
  const a = definition.contentArea, w = shape.size.width;
  return Math.max(24, measure(a.right, w, shape, definition) - measure(a.left, w, shape, definition));
}

/** A label as the lines it is drawn in: its own line breaks, then words wrapped to fit `width` when given. */
export function labelLines(label: string, style: Style, width?: number): string[] {
  const font = fontOf(style);
  const widthOf = (text: string) => textWidth(text, font);
  const wrapped = (line: string): string[] => {
    const fitsAsItIs = width === undefined || widthOf(line) <= width;
    if (fitsAsItIs) return [line];
    const lines = wrapWords(line, width, widthOf);
    return lines.length ? lines : [''];
  };
  return label.split('\n').flatMap(wrapped);
}

/** How much room a label needs: its widest line by its lines. A label outside its shape needs none inside it. */
/** How much room a label takes, unwrapped: one row per line of it. */
export function labelSize(label: string, style: Style) {
  const lines = label.split('\n'), font = fontOf(style);
  return { width: Math.max(...lines.map(l => textWidth(l, font))), height: lines.length * lineHeightOf(style) };
}

export function measureLabel(shape: Shape, style: Style) {
  if (!shape.label || style.labelPosition === 'above' || style.labelPosition === 'below') return { width: 0, height: 0 };
  const lines = labelLines(shape.label, style, wrapWidth(shape, definitionOf(shape))), font = fontOf(style);
  return { width: Math.max(...lines.map(l => textWidth(l, font))), height: lines.length * lineHeightOf(style) };
}

const styles = allStyles;
/** What the open canvas is checked against: its kind's shapes. */
export const catalogueNow = () => catalogueFor(docOf('freeform'));
/**
 * What a shape is drawn with: its own style, its kind's, the canvas's, then the app's. Remembered while the shape
 * and the canvas's style are the same objects, so a shape that didn't change keeps the very same style object
 * and isn't drawn again when something else on the canvas moves.
 */
const drawnStyles = new WeakMap<Shape, { canvas: unknown; style: Style }>();
export function styleOf(doc: FreeDoc, shape: Shape): Style {
  const known = drawnStyles.get(shape);
  if (known && known.canvas === doc.style) return known.style;
  // how the kind draws it (a relation's ends from its type) sits under the shape's own style
  const look = adapterFor(kindOf(doc), shape.definition)?.look?.(shape);
  const style = drawnStyle(look ? { ...shape, style: { ...look, ...shape.style } } : shape, doc, definitionOf(shape), styles);
  drawnStyles.set(shape, { canvas: doc.style, style });
  return style;
}
export const canvasStyleOf = (doc: FreeDoc): Style => drawnCanvasStyle(doc, styles);

/**
 * Where every shape is drawn, worked out once per version of the diagram. A box that comes out the same as last
 * time is the very same object as last time, so only the shapes that really moved are drawn again.
 */
const lastBox = new Map<string, DrawnBox>();
const sameBox = (a: DrawnBox, b: DrawnBox) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
const boxesOnce = oncePerObject(drawBoxes);
export function boxesOf(doc: FreeDoc): Map<string, DrawnBox> {
  return boxesOnce(doc);
}
function drawBoxes(doc: FreeDoc): Map<string, DrawnBox> {
  // a shape is as big as its label needs, or as what its renderer draws inside it
  const boxes = drawnBoxes(doc, catalogueFor(doc), (shape, definition) => (definition.renderer && renderers[definition.renderer]?.size?.(shape)) || measureLabel(shape, styleOf(doc, shape)));
  // a kind that arranges its shapes says where those are drawn; the rest are drawn where they are stored
  for (const [id, box] of arrangedNow(doc)?.boxes ?? []) if (boxes.has(id)) boxes.set(id, box);
  for (const [id, box] of boxes) { const was = lastBox.get(id); if (was && sameBox(was, box)) boxes.set(id, was); else lastBox.set(id, box); }
  if (lastBox.size > boxes.size * 4 + 1000) lastBox.clear();
  return boxes;
}
/** Where the canvas's kind draws the shapes it places, if it places any (a sequence does; free-form does not). */
export const arrangedNow = (doc: FreeDoc): Arranged | undefined => kindOf(doc).arrange?.(doc);
/** Whether a shape is drawn where its kind puts it, and so cannot be dragged to another place. */
export const isArranged = (doc: FreeDoc, id: string): boolean => { const a = arrangedNow(doc); return !!a && (a.boxes.has(id) || a.lines.has(id)); };
/**
 * The shapes the kind's own layer draws (src/diagrams/freeform/kindView.ts): what it arranges, and what its view says
 * it draws. Only the drawing is the layer's: the screen selects, moves, resizes, boxes and deletes them as it does
 * any shape (see `kindHandled` for what is still left out).
 */
export function kindDrawn(doc: FreeDoc): ReadonlySet<string> {
  return kindDrawnOnce(doc);
}
const kindDrawnOnce = oncePerObject((doc: FreeDoc): Set<string> => {
  const view = kindViews[doc.kind], placed = view && arrangedNow(doc);
  const own = new Set(placed ? [...placed.boxes.keys(), ...placed.lines.keys()] : []);
  if (view?.draws) for (const s of doc.shapes) if (view.draws(s)) own.add(s.id);
  return own;
});
/**
 * The shapes the kind's layer itself paints. A shape whose blueprint names a renderer is not one of them, though
 * its kind arranges it: the screen draws it, in its place in the order, like any shape (a component's card).
 */
export function layerDrawn(doc: FreeDoc): ReadonlySet<string> {
  return layerDrawnOnce(doc);
}
const layerDrawnOnce = oncePerObject((doc: FreeDoc): Set<string> => {
  const all = kindDrawn(doc);
  const drawn = (s: Shape) => { const r = definitionOf(s)?.renderer; return !!r && !!(isLine(s) ? lineRenderers[r] : renderers[r]); };
  return new Set(doc.shapes.filter(s => all.has(s.id) && !drawn(s)).map(s => s.id));
});
/**
 * The shapes the open canvas's kind places by their order (a sequence's lifelines and steps): a drag on one changes
 * the order, and what a block holds is what is between its start and end, not what is dropped on it.
 */
export function kindHandled(doc: FreeDoc): ReadonlySet<string> {
  return kindHandledOnce(doc);
}
const kindHandledOnce = oncePerObject((doc: FreeDoc): Set<string> => {
  const kind = kindOf(doc), drawn = kindDrawn(doc);
  return new Set(doc.shapes.filter(s => drawn.has(s.id) && handlingOf(kind, s.definition).move === 'order').map(s => s.id));
});
/** How the open canvas's kind lets a shape be moved and resized. */
export const handlingFor = (doc: FreeDoc, shape: Shape) => handlingOf(kindOf(doc), shape.definition);
/** The sides of a shape a line can be drawn out of: all four unless its kind says otherwise. */
export const dotSides = (doc: FreeDoc, shape: Shape) => adapterFor(kindOf(doc), shape.definition)?.joinsFrom;
export const definitionOf = (shape: Shape) => catalogueNow().definitions[shape.definition];
export const findShape = (doc: FreeDoc, id: string) => shapeIndex(doc).byId.get(id);

const asBox = (b: DrawnBox): Box => ({ x: b.x, y: b.y, w: b.width, h: b.height });
export const boxOfShape = (doc: FreeDoc, id: string): Box | null => { const b = boxesOf(doc).get(id); return b ? asBox(b) : null; };
/** The box around everything drawn. */
export function freeBounds(doc: FreeDoc): Box | null {
  const all = [...withHanging(doc, boxesOf(doc)).values()];
  if (!all.length) return null;
  const x = Math.min(...all.map(b => b.x)), y = Math.min(...all.map(b => b.y));
  return { x, y, w: Math.max(...all.map(b => b.x + b.width)) - x, h: Math.max(...all.map(b => b.y + b.height)) - y };
}

const feet = new WeakMap<Map<string, DrawnBox>, Map<string, DrawnBox>>();
/** The boxes with what hangs below each shape now (see KindView.hangs): the room it takes, and where a line joins its bottom. */
export function withHanging(doc: FreeDoc, boxes: Map<string, DrawnBox>): Map<string, DrawnBox> {
  const hangs = kindViews[doc.kind]?.hangs?.now();
  if (!hangs) return boxes;
  let all = feet.get(boxes);
  if (!all) {
    all = new Map(boxes);
    for (const s of doc.shapes) { const b = boxes.get(s.id), h = b && hangs(s); if (b && h) all.set(s.id, { ...b, height: b.height + h }); }
    feet.set(boxes, all);
  }
  return all;
}

/** The topmost shape under a point that a line can be attached to (not a line, and its kind allows it). */
export function connectableAt(doc: FreeDoc, p: Point, boxes = withHanging(doc, boxesOf(doc)), only?: (s: Shape) => boolean): Shape | undefined {
  for (let i = doc.shapes.length - 1; i >= 0; i--) {
    const s = doc.shapes[i], b = boxes.get(s.id);
    if (isLine(s) || !b || !definitionOf(s)?.connectable || (only && !only(s))) continue;
    if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return s;
  }
  return undefined;
}

/** Both ends of a line as any canvas has them, each moved from its shape's box onto the shape's outline. */
function onOutlines(doc: FreeDoc, line: ConnectorShape, ends: { start?: DrawnEnd; end?: DrawnEnd }, boxOf: (id: string) => DrawnBox | undefined): { start?: DrawnEnd; end?: DrawnEnd } {
  const definitions = catalogueFor(doc).definitions;
  const moved = (which: 'start' | 'end') => {
    const id = line[which]?.shape, shape = id ? shapeIndex(doc).byId.get(id) : undefined;
    return onOutline(ends[which], shape, shape && definitions[shape.definition], id ? boxOf(id) : undefined);
  };
  return { start: moved('start'), end: moved('end') };
}

/** A line as drawn, through the drawn boxes of the shapes it is attached to. */
/** A line's points; the same array as last time when they haven't moved, so the line isn't drawn again. */
const lastPoints = new Map<string, Point[]>();
/** Where a line's two ends are drawn, and on which side of their shapes: as its canvas's kind has it, or as on any canvas. */
export function endsOf(doc: FreeDoc, line: ConnectorShape, boxes = boxesOf(doc)): { start?: DrawnEnd; end?: DrawnEnd } {
  const boxOf = (id: string) => boxes.get(id);
  const ends = kindOf(doc).ends?.(doc, line, boxOf) ?? onOutlines(doc, line, lineEnds(doc, line, boxOf), boxOf), below = withHanging(doc, boxes);
  if (below === boxes) return ends;
  // the sides are chosen by the shapes themselves, so nothing turns when something hangs below one; only an end on a bottom moves down
  const down = (end: DrawnEnd | undefined, id: string | undefined): DrawnEnd | undefined => {
    const b = id && end?.side === 'bottom' ? below.get(id) : undefined;
    return b ? { side: end!.side, at: { x: end!.at.x, y: b.y + b.height } } : end;
  };
  return { start: down(ends.start, line.start?.shape), end: down(ends.end, line.end?.shape) };
}
export function pointsOf(doc: FreeDoc, line: ConnectorShape, boxes = boxesOf(doc)): Point[] {
  const { start, end } = endsOf(doc, line, boxes);
  const points = [...(start ? [start.at] : []), ...line.bends, ...(end ? [end.at] : [])], was = lastPoints.get(line.id);
  if (was && was.length === points.length && was.every((p, i) => p.x === points[i].x && p.y === points[i].y)) return was;
  if (lastPoints.size > 20000) lastPoints.clear();
  lastPoints.set(line.id, points);
  return points;
}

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
export const frameAt = (doc: FreeDoc, p: Point, before = boxesOf(doc), moving: ReadonlySet<string> = new Set()) => {
  // what its kind places by order (a sequence's block) holds what the kind says, not what is dropped on it
  const own = kindHandled(doc);
  return containerAt(doc, catalogueFor(doc), before, p, own.size ? new Set([...moving, ...own]) : moving);
};
