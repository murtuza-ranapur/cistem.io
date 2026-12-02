/**
 * Everything that changes a free-form diagram. Each function builds edits (plain records) and hands them to
 * `apply`, which is the only place the document changes: the core checks every rule first, and an edit it
 * refuses changes nothing and tells the user why.
 */
import { changeAll, openEditor } from '../../core/editor';
import { add, attach, bend, connect, free, move, remove as removeEdit, reorder, setLabel, Refused, type Edit, type Layer } from '../../core/edits';
import type { LineEnd } from '../../core/geometry';
import { isLine, movesWith, type Point as CorePoint, type Shape, type Surface } from '../../core/model';
import { catalogue, type FreeDoc } from '../../domain/freeform';
import { change, select, selectedIds, selectOne } from '../../store/editor';
import * as history from '../../store/history';
import { centre, type Point } from '../../store/viewport';
import { hint } from '../../store/ui';
import { docOf } from '../shared';
import { boxesOf, findShape, snap } from './model';
import { useFreeUi } from './ui';

const doc = () => docOf('freeform');
const newId = () => 's' + Math.random().toString(36).slice(2, 9);
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Apply edits as one change. The core applies them to a copy and checks its rules; only then does the open
 * document change, through the store, so undo, autosave and tabs work as for every other kind.
 */
export function apply(...edits: Edit[]): boolean {
  const before = doc();
  let after: FreeDoc;
  try { after = changeAll(openEditor(before), edits, catalogue).current; }
  catch (e) { if (!(e instanceof Refused)) throw e; hint(sentence(e.message), 2600); return false; }
  if (after !== before) change('freeform', d => { d.shapes = after.shapes; });
  return true;
}

export const selectedShapes = (): string[] => selectedIds('shape').filter(id => !!findShape(doc(), id));

// ---------- adding ----------
/** The free spot nearest the middle of the view for a box of w × h: one that touches no other shape. */
function freeSpot(w: number, h: number): Point {
  const c = centre(), taken = [...boxesOf(doc()).values()], gap = 24;
  const free = (x: number, y: number) => taken.every(b => x + w + gap <= b.x || b.x + b.width + gap <= x || y + h + gap <= b.y || b.y + b.height + gap <= y);
  for (let ring = 0; ring < 14; ring++) for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
    const x = snap(c.x - w / 2 + dx * (w + 40)), y = snap(c.y - h / 2 + dy * (h + 40));
    if (free(x, y)) return { x, y };
  }
  return { x: snap(c.x - w / 2), y: snap(c.y - h / 2) };
}

/** Add a shape of `kind` (at `at`, or near the middle of the view), select it, and start typing its label. */
export function addShape(kind: string, at?: Point) {
  const definition = catalogue.definitions[kind]; if (!definition) return;
  const size = definition.canContain ? { width: 320, height: 200 } : { width: 120, height: 60 };
  const id = newId(), where = at ? { x: snap(at.x), y: snap(at.y) } : freeSpot(size.width, size.height);
  if (!apply(add(id, kind, where, { size, ...(definition.canContain && { label: definition.name }) }))) return;
  selectOne('shape', id);
  if (!definition.canContain) requestAnimationFrame(() => startLabel(id));
}

// ---------- lines ----------
/** Every line end attaches to the middle of a side: tidy, and on the outline of every kind of shape. */
const middleOf = (shape: string, surface: Surface) => ({ shape, surface, position: 0.5 });

/** Draw a line from the middle of a shape's side to another shape's side, or to a free point. */
export function drawLine(from: string, fromSide: Surface, to: { shape: string; side: Surface } | CorePoint): string | null {
  const id = newId();
  const end = 'shape' in to ? middleOf(to.shape, to.side) : { x: snap(to.x), y: snap(to.y) };
  if (!apply(connect(id, 'arrow', middleOf(from, fromSide), end))) return null;
  selectOne('shape', id);
  return id;
}
/** A line on its own, attached to nothing, ready to be dragged into place. */
export function addLine(at?: CorePoint) {
  const id = newId(), c = at ?? centre(), x = snap(c.x - 80), y = snap(c.y);
  if (apply(connect(id, 'arrow', { x, y }, { x: x + 160, y }))) selectOne('shape', id);
}
export const attachEnd = (line: string, which: LineEnd, shape: string, side: Surface) => apply(attach(line, which, middleOf(shape, side)));
export const freeEnd = (line: string, which: LineEnd, at: CorePoint) => apply(free(line, which, { x: snap(at.x), y: snap(at.y) }));
export const setBends = (line: string, points: CorePoint[]) => apply(bend(line, points.map(p => ({ x: snap(p.x), y: snap(p.y) }))));
export function straighten(line: string) { apply(bend(line, [])); }

// ---------- labels ----------
export const startLabel = (id: string) => useFreeUi.setState({ editing: id });
export const stopLabel = () => useFreeUi.setState({ editing: null });
export const label = (id: string, text: string) => apply(setLabel(id, text.trim()));

// ---------- moving ----------
/**
 * The edits that move every one of `ids` by the same amount. Moving a shape already takes its group and what is
 * inside it, so anything one of the others brings along is not moved a second time.
 */
export function moves(ids: string[], dx: number, dy: number): Edit[] {
  const edits: Edit[] = [], taken = new Set<string>();
  for (const id of ids) {
    if (taken.has(id)) continue;
    edits.push(move(id, dx, dy));
    for (const s of movesWith(doc(), id)) taken.add(s.id);
  }
  return edits;
}
export function nudge(dx: number, dy: number): boolean {
  const ids = selectedShapes(); if (!ids.length) return false;
  apply(...moves(ids, dx, dy));
  return true;
}

// ---------- order ----------
export function restack(to: Layer) {
  const ids = selectedShapes(); if (!ids.length) return;
  // keep the selection's own order: to the front in list order, to the back in reverse
  const inOrder = doc().shapes.filter(s => ids.includes(s.id)).map(s => s.id);
  apply(...(to === 'back' || to === 'backward' ? inOrder.reverse() : inOrder).map(id => reorder(id, to)));
}

// ---------- removing, selecting ----------
export function remove() {
  const ids = selectedShapes(); if (!ids.length) return;
  // a line can go with the shape it was attached to, so only delete what is still there
  history.transaction(() => { for (const id of ids) if (findShape(doc(), id)) apply(removeEdit(id)); });
  select(null);
}
export function selectAll() {
  const ids = doc().shapes.map(s => s.id);
  if (ids.length) select({ type: 'shape', ids });
}

// ---------- copying ----------
const CLIP = 'cistem/shapes';
type Copied = Pick<Shape, 'definition' | 'location' | 'size' | 'label' | 'properties'>;
/** The selected shapes as text. Lines and what a shape is inside are left out for now. */
export function copy(): string | null {
  const shapes = doc().shapes.filter(s => selectedShapes().includes(s.id) && !isLine(s));
  if (!shapes.length) return null;
  return JSON.stringify({ [CLIP]: shapes.map(({ definition, location, size, label, properties }): Copied => ({ definition, location, size, ...(label !== undefined && { label }), ...(properties && { properties }) })) });
}
/** Paste copied shapes: at `at` (their top-left corner), or a little down and right of where they were. */
export function paste(text: string, at: Point | null, repeat: number): boolean {
  let copied: Copied[];
  try { copied = JSON.parse(text)?.[CLIP]; } catch { return false; }
  if (!Array.isArray(copied) || !copied.length) return false;
  const left = Math.min(...copied.map(s => s.location.x)), top = Math.min(...copied.map(s => s.location.y));
  const dx = at ? snap(at.x) - left : 24 * repeat, dy = at ? snap(at.y) - top : 24 * repeat;
  const ids = copied.map(newId);
  const ok = apply(...copied.map((s, i) => add(ids[i], s.definition, { x: s.location.x + dx, y: s.location.y + dy }, { size: s.size, ...(s.label !== undefined && { label: s.label }), ...(s.properties && { properties: s.properties }) })));
  if (ok) select({ type: 'shape', ids });
  return ok;
}
export function duplicate() { const text = copy(); if (text) paste(text, null, 1); }
