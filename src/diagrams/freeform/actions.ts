/**
 * Everything that changes a free-form diagram. Each function builds edits (plain records) and hands them to
 * `apply`, which is the only place the document changes: the core checks every rule first, and an edit it
 * refuses changes nothing and tells the user why.
 */
import { textMarks } from './textMarks';
import { changeAll, openEditor } from '../../core/editor';
import { add, attach, bend, insert, connect, free, setCanvasStyle, setStyle, group as groupEdit, move, putInside, remove as removeEdit, reorder, resize, setLabel, setProperty, clearProperty, takeOut, ungroup as ungroupEdit, Refused, type Edit, type Layer } from '../../core/edits';
import type { LineEnd } from '../../core/geometry';
import { styleFields } from '../../core/style';
import { childrenOf, insideOf, isLine, movesWith, newSize, type Box, type Point as CorePoint, type Shape } from '../../core/model';
import type { FreeDoc } from '../../domain/freeform';
import { catalogueFor, kindOf } from '../../kinds';
import { handlingOf, lineFrom } from '../../core/kind';
import { CLIP, copied, copies, type Clip } from '../../core/clipboard';
import { styles as allStyles } from '../../styles';
import { change, editor, select, selectedIds, selectOne } from '../../store/editor';
import * as history from '../../store/history';
import { centre, pointerWorld, type Point } from '../../store/viewport';
import { hint } from '../../store/ui';
import { docOf } from '../shared';
import { boxesOf, definitionOf, findShape, frameAt, snap } from './model';
import { useFreeUi } from './ui';
import { shrink } from './pictures';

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
  try { after = changeAll(openEditor(before), edits, catalogueFor(before)).current; }
  catch (e) { if (!(e instanceof Refused)) throw e; hint(sentence(e.message), 2600); return false; }
  // whichever kind of diagram is open, it is a canvas: this screen draws them all
  if (after !== before) change(editor().open.kind as 'freeform', d => { d.shapes = after.shapes; if (after.style) d.style = after.style; else delete d.style; });
  return true;
}

export const selectedShapes = (): string[] => selectedIds('shape').filter(id => !!findShape(doc(), id));

// ---------- groups ----------
/** A shape's group: every shape that shares its group id (just the shape, when it has none). */
export function groupOf(id: string): string[] {
  const s = findShape(doc(), id);
  return s?.groupId === undefined ? [id] : doc().shapes.filter(x => x.groupId === s.groupId).map(x => x.id);
}
/** True when `ids` are exactly one whole group (of two or more). */
export function isWholeGroup(ids: string[]): boolean {
  if (ids.length < 2) return false;
  const members = groupOf(ids[0]);
  return members.length === ids.length && members.every(m => ids.includes(m));
}
/**
 * True when one member of a group is selected on its own (picked out with a second click or ⌘-click). It then
 * moves, resizes and deletes on its own; Escape goes back to its group.
 */
export function pickedFromGroup(ids = selectedShapes()): boolean {
  return ids.length === 1 && findShape(doc(), ids[0])?.groupId !== undefined && groupOf(ids[0]).length > 1;
}
/** Select a shape's whole group, with that shape first (the panel shows it). */
export function selectGroupOf(id: string) {
  const members = groupOf(id);
  select({ type: 'shape', ids: [id, ...members.filter(m => m !== id)] });
}
/** Group the selected shapes (two or more), and keep them selected. */
export function groupSelected(): boolean {
  const ids = selectedShapes(); if (ids.length < 2) return false;
  if (isWholeGroup(ids)) return true;
  apply(groupEdit(ids, 'g' + Math.random().toString(36).slice(2, 9)));
  return true;
}
/** Ungroup every group the selection touches; the shapes stay selected. */
export function ungroupSelected(): boolean {
  const groups = [...new Set(selectedShapes().map(id => findShape(doc(), id)?.groupId).filter((g): g is string => g !== undefined))];
  if (!groups.length) return false;
  apply(...groups.map(ungroupEdit));
  return true;
}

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
  const definition = catalogueFor(doc()).definitions[kind]; if (!definition) return;
  const size = newSize(definition);
  const id = newId(), where = at ? { x: snap(at.x), y: snap(at.y) } : freeSpot(size.width, size.height);
  // dropped onto a frame, it goes inside it
  const into = at ? frameAt(doc(), { x: where.x + size.width / 2, y: where.y + size.height / 2 }) : undefined;
  if (!apply(add(id, kind, where, { size, ...(definition.canContain && { label: definition.name }), ...(into && { parent: into.id }) }))) return;
  selectOne('shape', id);
  if (!definition.canContain) requestAnimationFrame(() => startLabel(id));
}

// ---------- lines ----------
/**
 * The line drawn out of the shape `from` on this canvas: what its kind says that shape is joined with (a call out
 * of a component), else the first line the kind offers (an arrow on free-form, a relation on a class canvas).
 */
export const lineKind = (from?: string): string => {
  const d = doc(), shape = from === undefined ? undefined : findShape(d, from);
  return lineFrom(kindOf(d), catalogueFor(d).definitions, shape?.definition) ?? 'arrow';
};
/** A line that joins two shapes and is nothing without them (a call, a relation, a message): it has no loose end. */
export const isConnection = (definition: string): boolean => !!catalogueFor(doc()).definitions[definition]?.connection;
/** Draw a line from a shape to another shape, or to a free point. An attached end floats: it sits on whichever side faces the rest of the line. */
export function drawLine(from: string, to: { shape: string } | CorePoint): string | null {
  const id = newId(), kind = lineKind(from);
  if (!('shape' in to) && isConnection(kind)) return null;
  const end = 'shape' in to ? { shape: to.shape } : { x: snap(to.x), y: snap(to.y) };
  if (!apply(connect(id, kind, { shape: from }, end))) return null;
  selectOne('shape', id);
  return id;
}
/** A line on its own, attached to nothing, ready to be dragged into place. */
export function addLine(at?: CorePoint) {
  const id = newId(), c = at ?? centre(), x = snap(c.x - 80), y = snap(c.y);
  if (apply(connect(id, lineKind(), { x, y }, { x: x + 160, y }))) selectOne('shape', id);
}
export const attachEnd = (line: string, which: LineEnd, shape: string) => apply(attach(line, which, { shape }));
export const freeEnd = (line: string, which: LineEnd, at: CorePoint) => apply(free(line, which, { x: snap(at.x), y: snap(at.y) }));
export const setBends = (line: string, points: CorePoint[]) => apply(bend(line, points.map(p => ({ x: snap(p.x), y: snap(p.y) }))));
export function straighten(line: string) { apply(bend(line, [])); }

// ---------- labels ----------
/**
 * Open the text box on one of a shape's texts: its label, or a property its kind draws as text. Which texts a
 * shape has, and where each is, is read from the drawing: an element marked `data-text` (see `textMarks`).
 * Without `text`, the first one the shape has, which is its name; a shape with none marked has its label.
 */
export const startLabel = (id: string, text?: string) => useFreeUi.setState({ editing: id, editingText: text ?? textMarks(id)[0]?.text ?? 'label' });
export const stopLabel = () => useFreeUi.setState({ editing: null });
/** Type `value` into the text `text` of a shape: its label, or a property. */
export const setText = (id: string, text: string, value: string) => text === 'label' ? label(id, value) : apply(value.trim() ? setProperty(id, text, value.trim()) : clearProperty(id, text));
/**
 * A kind of canvas may take over what typing a label does: on a class canvas a class's label is its name, and
 * renaming it renames it wherever it is used. Keyed by the kind's id; without one the label is just set.
 */
export const relabel: Record<string, (id: string, text: string) => boolean | undefined> = {};
export const label = (id: string, text: string) => relabel[doc().kind]?.(id, text.trim()) ?? apply(setLabel(id, text.trim()));

// ---------- moving ----------
/**
 * The edits that move every one of `ids` by the same amount. Moving a shape already takes its group and what is
 * inside it, so anything one of the others brings along is not moved a second time.
 */
export function moves(ids: string[], dx: number, dy: number): Edit[] {
  // a member picked out of its group moves on its own
  if (pickedFromGroup(ids)) return [move(ids[0], dx, dy, true)];
  const edits: Edit[] = [], taken = new Set<string>();
  for (const id of ids) {
    if (taken.has(id)) continue;
    edits.push(move(id, dx, dy));
    for (const s of movesWith(doc(), id)) taken.add(s.id);
  }
  return edits;
}
/** Everything that moves when `ids` are dragged: their groups (unless one member was picked out) and what is inside them. */
export function movingWith(ids: string[]): Set<string> {
  const d = doc(), lead = pickedFromGroup(ids) ? ids.map(id => findShape(d, id)!).filter(Boolean) : ids.flatMap(id => movesWith(d, id));
  return new Set(lead.flatMap(m => [m.id, ...insideOf(d, m.id).map(x => x.id)]));
}
export function nudge(dx: number, dy: number): boolean {
  const ids = selectedShapes(); if (!ids.length) return false;
  apply(...moves(ids, dx, dy));
  return true;
}

// ---------- size and frames ----------
/** Give a shape a new box: its size, and where it starts (so the edge being dragged is the one that moves). */
export const resizeTo = (id: string, box: Box) => apply(resize(id, box.width, box.height, { x: box.x, y: box.y }));

/** The edits that put each of `ids` into `frame`, or take them out of whatever they are in (frame null). */
export function reparent(ids: string[], frame: string | null): Edit[] {
  return ids.flatMap(id => {
    const s = findShape(doc(), id);
    if (!s || isLine(s) || (s.parent ?? null) === frame) return [];
    return [frame ? putInside(id, frame) : takeOut(id)];
  });
}
export const hasContents = (id: string) => childrenOf(doc(), id).length > 0;
/** Delete a frame and everything inside it (Delete on its own keeps what was inside). */
export function removeWithContents(id: string) { apply(removeEdit(id, true)); select(null); }

// ---------- order ----------
export function restack(to: Layer) {
  const ids = selectedShapes(); if (!ids.length) return;
  // keep the selection's own order: to the front in list order, to the back in reverse
  const inOrder = doc().shapes.filter(s => ids.includes(s.id)).map(s => s.id);
  apply(...(to === 'back' || to === 'backward' ? inOrder.reverse() : inOrder).map(id => reorder(id, to)));
}

// ---------- removing, selecting ----------
export function remove() { removeShapes(selectedShapes()); }
/** Delete these shapes (and what goes with them), as one step. */
export function removeShapes(chosen: string[]) {
  if (!chosen.length) return;
  // a connection (a call, a relation) cannot have a loose end: it goes with either of the shapes it joins
  const going = new Set(chosen), definitions = catalogueFor(doc()).definitions;
  const joined = doc().shapes.filter(s => isLine(s) && definitions[s.definition]?.connection && ((s.start && going.has(s.start.shape)) || (s.end && going.has(s.end.shape)))).map(s => s.id);
  const ids = [...joined.filter(id => !going.has(id)), ...chosen];
  // what else its kind says must change when these go (a block's branches, a note over a lifeline that is going)
  const first = kindOf(doc()).onDelete?.(doc(), ids) ?? [];
  // a line can go with the shape it was attached to, so only delete what is still there
  history.transaction(() => {
    for (const edit of first) if (!edit.shapeId || findShape(doc(), edit.shapeId)) apply(edit);
    for (const id of ids) if (findShape(doc(), id)) apply(removeEdit(id));
  });
  select(null);
}
export function selectAll() {
  const ids = doc().shapes.map(s => s.id);
  if (ids.length) select({ type: 'shape', ids });
}

// ---------- copying ----------
/**
 * The selected shapes as text: a piece of this canvas, in the form it is saved in. What is inside a chosen
 * container comes with it, and so does every line between two of the shapes copied (src/core/clipboard.ts).
 */
export function copy(): string | null {
  const shapes = copied(doc(), selectedShapes());
  if (!shapes.length) return null;
  const clip: Clip = { [CLIP]: 2, kind: doc().kind, shapes };
  return JSON.stringify(clip);
}
/** The shapes in copied text, or null when the text is not shapes copied from a canvas. */
function shapesIn(text: string): Shape[] | null {
  let read: unknown;
  try { read = JSON.parse(text); } catch { return null; }
  const clip = read as { [CLIP]?: unknown; shapes?: unknown } | null;
  // as copied before lines and contents came along: a list of shapes without ids
  if (Array.isArray(clip?.[CLIP])) return (clip[CLIP] as Omit<Shape, 'id'>[]).map((s, i) => ({ ...s, id: 'copied-' + i }) as Shape);
  return clip?.[CLIP] === 2 && Array.isArray(clip.shapes) ? clip.shapes as Shape[] : null;
}
/**
 * Paste copied shapes: at `at` (their top-left corner), else at the pointer when it is over the canvas, else a
 * little down and right of where they were (`beside`: always that). At a point they go inside the frame there.
 * On a canvas whose kind keeps an order (a sequence), where they go in that order: after what is selected,
 * inside what it is inside.
 */
export function paste(text: string, at: Point | null, repeat: number, beside = false): boolean {
  const from = shapesIn(text);
  if (!from?.length) return false;
  if (!beside) at ??= pointerWorld();
  const canvas = doc(), kind = kindOf(canvas), placed = from.filter(s => !isLine(s));
  const left = Math.min(...placed.map(s => s.location.x)), top = Math.min(...placed.map(s => s.location.y));
  const by = !placed.length ? { x: 0, y: 0 } : at ? { x: snap(at.x) - left, y: snap(at.y) - top } : { x: 24 * repeat, y: 24 * repeat };
  // where in an order they land: after the first selected shape the kind places by its order
  const after = selectedShapes().map(id => findShape(canvas, id)).find(s => s && handlingOf(kind, s.definition).move === 'order');
  const ordered = from.some(s => handlingOf(kind, s.definition).move === 'order');
  const inside = ordered ? { inside: after?.parent ?? null } : at && placed.length ? { inside: frameAt(canvas, at)?.id ?? null } : {};
  const made = copies(canvas, from, { newId, by, definitions: catalogueFor(canvas).definitions, ...inside });
  if (made.left) hint(made.shapes.length ? `${made.left} of them cannot go on this kind of diagram` : 'These cannot go on this kind of diagram', 2600);
  if (!made.shapes.length) return true;
  const shapes = kind.onPaste?.(canvas, made.shapes, made.ids) ?? made.shapes;
  if (!shapes.length) return true;
  const ok = apply(insert(shapes, ordered ? after?.id : undefined));
  // the copies end up selected: the shapes (and, in an order, its lines too: a message is a step in it)
  const picked = shapes.filter(s => !isLine(s) || handlingOf(kind, s.definition).move === 'order');
  if (ok) select({ type: 'shape', ids: (picked.length ? picked : shapes).map(s => s.id) });
  return true;
}
/** ⌘D: a copy of what is selected, beside it (in an order: right after it). */
export function duplicate() { const text = copy(); if (text) paste(text, null, 1, true); }

// ---------- style ----------
/**
 * Set style fields on several shapes as one step. A shape whose kind doesn't take a field is left out of
 * that field (an arrowhead set on a selection of boxes and lines lands on the lines only).
 */
export function styleShapes(ids: string[], set: Record<string, unknown> | ((takes: Set<string>) => Record<string, unknown>)): boolean {
  const d = doc(), edits: Edit[] = [];
  for (const id of ids) {
    const s = findShape(d, id); if (!s) continue;
    const takes = new Set(styleFields(definitionOf(s), allStyles).map(f => f.name));
    // `set` can depend on what each shape takes: one colour is a box's fill and border, and text's colour
    const mine = Object.fromEntries(Object.entries(typeof set === 'function' ? set(takes) : set).filter(([name]) => takes.has(name)));
    if (Object.keys(mine).length) edits.push(setStyle(id, mine));
  }
  return edits.length ? apply(...edits) : false;
}
/** Set some of the canvas's style: its background, or a default for every shape on it. */
export const styleCanvas = (set: Record<string, unknown>) => apply(setCanvasStyle(set));

// ---------- pictures ----------
/**
 * Put pictures on the canvas: each shrunk to keep the diagram small, placed at `at` (or the middle of the view)
 * and side by side when there are several, at most 320 wide and keeping its proportions. One undo step.
 */
export async function addPictures(files: File[], at?: Point): Promise<boolean> {
  const pictures = (await Promise.all(files.map(shrink))).filter((p): p is NonNullable<typeof p> => !!p);
  if (!pictures.length) { if (files.length) hint('Only PNG, JPEG, WebP and GIF pictures can be added', 2600); return false; }
  const edits: Edit[] = [], ids: string[] = [];
  let x = at?.x;
  for (const p of pictures) {
    const ratio = p.height / p.width, width = Math.min(320, p.width), height = Math.round(width * ratio);
    const where = x !== undefined && at ? { x: snap(x - (pictures.length === 1 ? width / 2 : 0)), y: snap(at.y - height / 2) } : freeSpot(width, height);
    const id = newId(); ids.push(id);
    edits.push(add(id, 'image', where, { size: { width, height }, properties: { src: p.src } }));
    if (x !== undefined) x += width + 24;
  }
  if (!apply(...edits)) return false;
  select({ type: 'shape', ids });
  return true;
}
