/**
 * Drawing on a canvas of any kind, as an assistant asks for it.
 *
 * An assistant speaks in shapes and lines ("a rectangle called Orders", "a line from Orders to Billing"). Each
 * request here is turned into the same edits the screen makes (src/core/edits.ts) and applied through the same
 * editor, so the same rules decide what is allowed. Nothing here changes a canvas any other way.
 *
 * It works on every kind of canvas, because every kind is a canvas of shapes. What can be drawn is what the
 * canvas's kind offers (a class on a class diagram, a component on a system), and the kind's own rules are kept.
 *
 * Every function takes a canvas and a request and returns the new canvas with a short answer. A request that
 * makes no sense throws `Refused` with a sentence the assistant can act on, and changes nothing.
 */
import { changeAll, openEditor } from '../core/editor';
import { add, connect, putInside, Refused, resize, move, setLabel, setStyle, takeOut, type Edit } from '../core/edits';
import { storedBox } from '../core/box';
import { isLine, newSize, type Box, type Canvas, type ConnectorShape, type Point, type Shape, type ShapeDefinition, type Size, type Surface } from '../core/model';
import type { Catalogue } from '../core/properties';
import { catalogueFor, kindOf } from '../kinds';
import { removalEdits } from '../kinds/removal';
import { lineFrom, offered } from '../core/kind';

// ---------- what an assistant sends ----------

/** A shape to add. Left out: its id is made up, its size is the usual one for its type, its place is a free one. */
export interface NewShape {
  id?: string;
  type: string;
  label?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** The id of the frame it goes in. */
  inside?: string;
  style?: Record<string, unknown>;
}

/**
 * A line to draw between two shapes. A side left out floats: it goes on whichever side faces the other shape.
 * Its type left out, it is the line its kind of canvas joins that shape with (a call out of a component, a
 * relation out of a class), or a plain line.
 */
export interface NewLine {
  id?: string;
  type?: string;
  from: string;
  to: string;
  label?: string;
  fromSide?: Surface;
  toSide?: Surface;
  style?: Record<string, unknown>;
}

/** What to change about one shape or line. Only what is given changes. */
export interface ShapeChange {
  id: string;
  label?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** The id of the frame to put it in, or null to take it out of the one it is in. */
  inside?: string | null;
  style?: Record<string, unknown>;
}

export interface Drawing { shapes?: NewShape[]; lines?: NewLine[] }
export interface Changes { shapes: ShapeChange[] }
export interface Removal { ids: string[]; withContents?: boolean }

// ---------- what an assistant gets back ----------

export interface ShapeSummary { id: string; type: string; label?: string; x: number; y: number; width: number; height: number; inside?: string }
export interface LineSummary { id: string; from?: string; to?: string; label?: string }
export interface CanvasSummary { shapes: ShapeSummary[]; lines: LineSummary[] }

export interface ShapeType { type: string; name: string; about?: string; width: number; height: number; holdsOtherShapes: boolean }
export interface StyleChoice { name: string; values: string; usual: unknown }
export interface DrawingKit { shapes: ShapeType[]; lines: string[]; styles: StyleChoice[] }

// ---------- lines ----------

/** The plain line: what joins two shapes when their kind of canvas says nothing else. */
const PLAIN_LINE = 'arrow';
const SIDES: Surface[] = ['top', 'right', 'bottom', 'left'];

// ---------- ids ----------

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

function newId(prefix: string): string {
  return prefix + Math.random().toString(36).slice(2, 10);
}

/** The id a new shape or line gets: the one asked for, if it is usable and free, else a made-up one. */
function idFor(asked: string | undefined, prefix: string, taken: Set<string>): string {
  if (asked === undefined) return newId(prefix);
  if (!ID_PATTERN.test(asked)) throw new Refused(`"${asked}" cannot be an id: use up to 40 letters, digits, - or _`);
  if (taken.has(asked)) throw new Refused(`there is already a shape with the id "${asked}"`);
  return asked;
}

// ---------- finding a free place ----------

const GAP = 40;
const ROW_WIDTH = 880;

/**
 * Places for new shapes that were given none: in rows under everything else, left to right, so a new shape never
 * lands on another one. "Everything else" is what is already on the canvas and what the same request gives a
 * place of its own.
 */
class FreePlaces {
  private readonly left: number;
  private x: number;
  private y: number;
  private rowHeight = 0;

  constructor(taken: Box[]) {
    const boxes = taken;
    this.left = boxes.length ? Math.min(...boxes.map(box => box.x)) : 0;
    this.x = this.left;
    this.y = boxes.length ? Math.max(...boxes.map(bottomOf)) + GAP : 0;
  }

  next(size: Size): Point {
    const rowIsFull = this.x > this.left && this.x + size.width > this.left + ROW_WIDTH;
    if (rowIsFull) this.startNewRow();
    const place = { x: this.x, y: this.y };
    this.x += size.width + GAP;
    this.rowHeight = Math.max(this.rowHeight, size.height);
    return place;
  }

  private startNewRow(): void {
    this.x = this.left;
    this.y += this.rowHeight + GAP;
    this.rowHeight = 0;
  }
}

function bottomOf(box: Box): number {
  return box.y + box.height;
}

/** The boxes new shapes must keep clear of: every shape on the canvas, and every new one that says where it goes. */
function takenBoxes(canvas: Canvas, asked: NewShape[], catalogue: Catalogue): Box[] {
  const onCanvas = canvas.shapes.filter(shape => !isLine(shape)).map(storedBox);
  const placedByRequest = asked.filter(hasPlace).map(shape => boxAsked(shape, catalogue));
  return [...onCanvas, ...placedByRequest];
}

function hasPlace(asked: NewShape): boolean {
  return asked.x !== undefined && asked.y !== undefined;
}

function sizeAsked(asked: NewShape, definition: ShapeDefinition | undefined): Size {
  const usual = definition ? newSize(definition) : { width: 0, height: 0 };
  return { width: asked.width ?? usual.width, height: asked.height ?? usual.height };
}

function boxAsked(asked: NewShape, catalogue: Catalogue): Box {
  return { x: asked.x!, y: asked.y!, ...sizeAsked(asked, catalogue.definitions[asked.type]) };
}

// ---------- reading requests ----------

function definitionOf(type: string, catalogue: Catalogue, canvas: Canvas): ShapeDefinition {
  const definition = catalogue.definitions[type];
  const drawable = shapeTypesOf(canvas, catalogue).map(shapeType => shapeType.type);
  if (definition && !definition.line && !drawable.includes(type)) {
    // the kind's own parts are added in its own terms, as its own palette does on the screen
    throw new Refused(`"${type}" is one of this ${kindOf(canvas).name} diagram's own parts: add it with that kind's own tools; these tools can then move, style and remove it`);
  }
  if (!definition || !drawable.includes(type)) {
    throw new Refused(`"${type}" is not a type of shape here: use one of ${drawable.join(', ')}`);
  }
  return definition;
}

function sideOf(side: Surface | undefined, which: string): Surface | undefined {
  if (side === undefined) return undefined;
  if (!SIDES.includes(side)) throw new Refused(`${which} "${side}" is not a side: use top, right, bottom or left`);
  return side;
}

function existing(canvas: Canvas, id: string): Shape {
  const shape = canvas.shapes.find(candidate => candidate.id === id);
  if (!shape) throw new Refused(`there is no shape with the id "${id}"`);
  return shape;
}

function hasStyle(style: Record<string, unknown> | undefined): style is Record<string, unknown> {
  return !!style && Object.keys(style).length > 0;
}

// ---------- requests as edits ----------

function editsToAddShape(asked: NewShape, id: string, definition: ShapeDefinition, places: FreePlaces): Edit[] {
  const size = sizeAsked(asked, definition);
  const location = hasPlace(asked) ? { x: asked.x!, y: asked.y! } : places.next(size);
  // a frame with no name is called what it is, as one added by hand is
  const label = asked.label ?? (definition.canContain ? definition.name : undefined);

  const edits = [add(id, asked.type, location, { size, label, parent: asked.inside })];
  if (hasStyle(asked.style)) edits.push(setStyle(id, asked.style));
  return edits;
}

function editsToAddLine(asked: NewLine, id: string, type: string): Edit[] {
  const start = { shape: asked.from, surface: sideOf(asked.fromSide, 'fromSide') };
  const end = { shape: asked.to, surface: sideOf(asked.toSide, 'toSide') };

  const edits = [connect(id, type, start, end, { label: asked.label })];
  if (hasStyle(asked.style)) edits.push(setStyle(id, asked.style));
  return edits;
}

function editsToChange(shape: Shape, change: ShapeChange): Edit[] {
  const edits: Edit[] = [];
  if (change.label !== undefined) edits.push(setLabel(shape.id, change.label));
  edits.push(...editsToMove(shape, change));
  edits.push(...editsToResize(shape, change));
  if (change.inside === null) edits.push(takeOut(shape.id));
  if (typeof change.inside === 'string') edits.push(putInside(shape.id, change.inside));
  if (hasStyle(change.style)) edits.push(setStyle(shape.id, change.style));
  return edits;
}

function editsToMove(shape: Shape, change: ShapeChange): Edit[] {
  if (change.x === undefined && change.y === undefined) return [];
  if (isLine(shape)) throw new Refused(`"${shape.id}" is a line: it goes where the shapes it joins are, so it has no x or y`);
  const dx = (change.x ?? shape.location.x) - shape.location.x;
  const dy = (change.y ?? shape.location.y) - shape.location.y;
  return dx || dy ? [move(shape.id, dx, dy)] : [];
}

function editsToResize(shape: Shape, change: ShapeChange): Edit[] {
  if (change.width === undefined && change.height === undefined) return [];
  if (isLine(shape)) throw new Refused(`"${shape.id}" is a line: it has no width or height`);
  const width = change.width ?? shape.size.width;
  const height = change.height ?? shape.size.height;
  return [resize(shape.id, width, height)];
}

// ---------- applying ----------

function apply(canvas: Canvas, edits: Edit[]): Canvas {
  return changeAll(openEditor(canvas), edits, catalogueFor(canvas)).current;
}

// ---------- the tools ----------

/** What can be drawn on this canvas: its types of shape, its types of line, and the styles they can be given. */
export function drawingKit(canvas: Canvas): DrawingKit {
  const catalogue = catalogueFor(canvas);
  return { shapes: shapeTypesOf(canvas, catalogue), lines: lineTypesOf(canvas, catalogue), styles: styleChoicesOf(catalogue) };
}

/** The definitions this canvas's kind offers, in the order of its palette. */
function offeredDefinitions(canvas: Canvas, catalogue: Catalogue): ShapeDefinition[] {
  const ids = offered(kindOf(canvas)).flatMap(category => category.definitions);
  return ids.map(id => catalogue.definitions[id]).filter(definition => definition !== undefined);
}

function shapeTypesOf(canvas: Canvas, catalogue: Catalogue): ShapeType[] {
  const shapes = offeredDefinitions(canvas, catalogue).filter(definition => !definition.line);
  return shapes.map(shapeTypeOf);
}

function lineTypesOf(canvas: Canvas, catalogue: Catalogue): string[] {
  const lines = offeredDefinitions(canvas, catalogue).filter(definition => definition.line);
  return lines.map(definition => definition.id);
}

/**
 * The type of a new line: the one asked for, else the line this kind of canvas joins the shape it starts on
 * with, else a plain line. `typeOfShape` knows the shapes on the canvas and those added by the same request.
 */
function lineTypeFor(asked: NewLine, canvas: Canvas, catalogue: Catalogue, typeOfShape: Map<string, string>): string {
  if (asked.type !== undefined) {
    const known = lineTypesOf(canvas, catalogue);
    if (!known.includes(asked.type)) throw new Refused(`"${asked.type}" is not a type of line here: use one of ${known.join(', ')}`);
    return asked.type;
  }
  const startsOn = typeOfShape.get(asked.from);
  return lineFrom(kindOf(canvas), catalogue.definitions, startsOn) ?? PLAIN_LINE;
}

function shapeTypeOf(definition: ShapeDefinition): ShapeType {
  const size = newSize(definition);
  return {
    type: definition.id, name: definition.name, ...(definition.about && { about: definition.about }),
    width: size.width, height: size.height, holdsOtherShapes: definition.canContain,
  };
}

function styleChoicesOf(catalogue: Catalogue): StyleChoice[] {
  const styles = catalogue.styles;
  if (!styles) return [];
  const forShapes = Object.values(styles.fields).filter(field => field.for === 'shape');
  return forShapes.map(field => ({ name: field.name, values: styles.types[field.type]?.called ?? field.type, usual: field.appDefault }));
}

/** Everything on the canvas, as an assistant reads it: each shape with its place and size, each line with its ends. */
export function summaryOf(canvas: Canvas): CanvasSummary {
  const lines = canvas.shapes.filter(isLine);
  const shapes = canvas.shapes.filter(shape => !isLine(shape));
  return { shapes: shapes.map(shapeSummary), lines: lines.map(lineSummary) };
}

function shapeSummary(shape: Shape): ShapeSummary {
  return {
    id: shape.id, type: shape.definition, ...(shape.label && { label: shape.label }),
    x: shape.location.x, y: shape.location.y, width: shape.size.width, height: shape.size.height,
    ...(shape.parent && { inside: shape.parent }),
  };
}

function lineSummary(line: ConnectorShape): LineSummary {
  return {
    id: line.id,
    ...(line.start && { from: line.start.shape }),
    ...(line.end && { to: line.end.shape }),
    ...(line.label && { label: line.label }),
  };
}

/** Add shapes, then the lines between them. A line may join a shape added in the same request, by the id given to it. */
export function draw(canvas: Canvas, drawing: Drawing): { canvas: Canvas; shapeIds: string[]; lineIds: string[] } {
  const catalogue = catalogueFor(canvas);
  const places = new FreePlaces(takenBoxes(canvas, drawing.shapes ?? [], catalogue));
  const taken = new Set(canvas.shapes.map(shape => shape.id));
  const typeOfShape = new Map(canvas.shapes.map(shape => [shape.id, shape.definition]));
  const edits: Edit[] = [];

  const shapeIds = (drawing.shapes ?? []).map(asked => {
    const definition = definitionOf(asked.type, catalogue, canvas);
    const id = idFor(asked.id, 's', taken);
    taken.add(id);
    typeOfShape.set(id, asked.type);
    edits.push(...editsToAddShape(asked, id, definition, places));
    return id;
  });

  const lineIds = (drawing.lines ?? []).map(asked => {
    const id = idFor(asked.id, 'l', taken);
    taken.add(id);
    edits.push(...editsToAddLine(asked, id, lineTypeFor(asked, canvas, catalogue, typeOfShape)));
    return id;
  });

  return { canvas: apply(canvas, edits), shapeIds, lineIds };
}

/** Change shapes and lines: their label, place, size, frame and style. */
export function change(canvas: Canvas, changes: Changes): { canvas: Canvas; changed: string[] } {
  const edits = changes.shapes.flatMap(shapeChange => editsToChange(existing(canvas, shapeChange.id), shapeChange));
  return { canvas: apply(canvas, edits), changed: changes.shapes.map(shapeChange => shapeChange.id) };
}

/**
 * Remove shapes and lines, with what goes with them on this kind of canvas (../kinds/removal.ts). What is inside a
 * removed frame stays, unless `withContents` says it goes too.
 */
export function erase(canvas: Canvas, removal: Removal): { canvas: Canvas; removed: string[] } {
  for (const id of removal.ids) existing(canvas, id);
  const edits = removalEdits(canvas, removal.ids, removal.withContents ?? false);

  let current = canvas;
  for (const edit of edits) {
    // one edit may be about a shape an earlier one already removed
    const stillThere = edit.shapeId === undefined || current.shapes.some(shape => shape.id === edit.shapeId);
    if (stillThere) current = apply(current, [edit]);
  }
  const removed = canvas.shapes.map(shape => shape.id).filter(id => !current.shapes.some(shape => shape.id === id));
  return { canvas: current, removed };
}
