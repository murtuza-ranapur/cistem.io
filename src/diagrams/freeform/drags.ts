/**
 * Everything that can be dragged on the free-form canvas, one small drag each:
 *   - shapes (the whole selection), landing in the frame they are let go over
 *   - a resize handle
 *   - a shape's dot, to draw a line: onto a shape to join them, onto empty canvas for a loose end
 *   - on a selected line: an end (onto a shape or off it), a bend, or the middle of a piece to add a bend
 *   - a selection box
 * Each is a Drag (see src/input/intents.ts). None of them knows whether a mouse or a finger is doing the dragging.
 */
import { isLine, type Box, type Point, type Surface } from '../../core/model';
import { attachPoint, type LineEnd } from '../../core/geometry';
import type { Drag, Press } from '../../input/intents';
import { editor, select } from '../../store/editor';
import * as history from '../../store/history';
import { hint, holdPanel, releasePanel } from '../../store/ui';
import { docOf } from '../shared';
import { apply, attachEnd, drawLine, freeEnd, groupOf, isConnection, lineKind, moves, movingWith, reparent, resizeTo, selectedShapes, setBends } from './actions';
import { withHanging, boxesOf, connectableAt, definitionOf, findShape, frameAt, handlingFor, snap } from './model';
import type { Handle } from './ShapeView';
import { drawnLine } from './routes';
import { useFreeUi } from './ui';

const shapeUnder = (p: Point, except?: string) => { const s = connectableAt(docOf('freeform'), p); return s && s.id !== except ? s : undefined; };
/** A shape with room inside it for others. */
export const isFrame = (id: string) => { const s = findShape(docOf('freeform'), id); return !!s && !isLine(s) && !!definitionOf(s)?.canContain; };

/**
 * Move everything selected, by dragging the shape `id`. That shape lands on the grid and the rest keep their
 * distance from it. `pickOut`: its whole group is selected, so a click without a drag picks this one out of it.
 */
export function moveShapes(from: Press, id: string, pickOut: boolean): Drag | null {
  const doc = docOf('freeform'), shape = findShape(doc, id); if (!shape) return null;
  const ids = selectedShapes(), at = { ...shape.location };
  // where everything was drawn when the drag began (frames are judged by it), and everything that moves along
  const before = boxesOf(doc), moving = movingWith(ids);
  let done = { x: 0, y: 0 };
  /** What is selected, as the panel knows it: it stays shut after a drag, so it does not open over what was moved. */
  const key = () => { const s = editor().selection; return s ? s.type + ':' + s.ids[0] : ''; };
  // from the press: the panel waits to see whether this is a click (it opens) or a drag (it stays shut)
  holdPanel();
  return {
    start() {
      history.begin();                                            // the whole drag is one undo step
      useFreeUi.setState({ moving: new Map([...moving].flatMap(m => { const b = before.get(m); return b ? [[m, b] as const] : []; })) });
    },
    move(to) {
      // the frame it would land in, judged by where frames were before the drag
      const into = frameAt(docOf('freeform'), to.at, before, moving)?.id ?? null;
      if (into !== useFreeUi.getState().dropInto) useFreeUi.setState({ dropInto: into });
      const want = { x: snap(at.x + to.at.x - from.at.x) - at.x, y: snap(at.y + to.at.y - from.at.y) - at.y };
      const step = { x: want.x - done.x, y: want.y - done.y };
      if ((step.x || step.y) && apply(...moves(ids, step.x, step.y))) done = want;
    },
    end(p) {
      // what was dragged lands in the frame under the pointer, or in none; what is inside it comes along
      const now = docOf('freeform'), into = frameAt(now, p.at, before, moving)?.id ?? null;
      const top = [...moving].filter(m => { const s = findShape(now, m); return s && !isLine(s) && !(s.parent && moving.has(s.parent)); });
      const edits = reparent(top, into);
      if (edits.length) apply(...edits);
      useFreeUi.setState({ dropInto: null, moving: null });
      history.end();
      releasePanel(false, key());
    },
    click() { releasePanel(true, key()); if (pickOut) select({ type: 'shape', ids: [id] }); },
  };
}

/** Resize the shape `id` by one of its handles. With Shift, a corner keeps the shape's proportions. */
export function resizeShape(from: Press, id: string, handle: Handle): Drag | null {
  const doc = docOf('freeform'), start = boxesOf(doc).get(id), shape = findShape(doc, id); if (!start || !shape) return null;
  // what its kind says about its size: only as wide as that allows
  const { width: limits } = handlingFor(doc, shape);
  const within = (b: Box): Box => {
    if (!limits) return b;
    // drawn about its middle: the side that is dragged moves, and the other side as far the other way
    const wanted = limits.centred ? start.width + 2 * (b.width - start.width) : b.width;
    const width = Math.min(limits.max, Math.max(limits.min, limits.centred ? snap(wanted) : wanted));
    return { ...b, width, x: limits.centred ? start.x + (start.width - width) / 2 : handle.includes('w') ? b.x + b.width - width : b.x };
  };
  return {
    start: () => history.begin(),
    move: to => resizeTo(id, within(resized(start, handle, to.at.x - from.at.x, to.at.y - from.at.y, to.shift))),
    end: () => history.end(),
  };
}

/** Draw a line out of the dot on `side` of the shape `from`. */
export function drawFrom(from: string, side: Surface): Drag | null {
  const doc = docOf('freeform'), boxes = boxesOf(doc), box = (side === 'bottom' ? withHanging(doc, boxes) : boxes).get(from); if (!box) return null;
  const start = attachPoint(box, side);
  // a line that is nothing without its two shapes (a call, a relation, a message) is not left with a loose end
  const line = lineKind(from), joins = isConnection(line);
  // what it can be let go on: a shape joined with the same line (a call runs from a component to a component)
  const under = (p: Point) => { const s = connectableAt(docOf('freeform'), p, undefined, s => lineKind(s.id) === line); return s && s.id !== from ? s : undefined; };
  return {
    move(to) {
      const over = under(to.at)?.id ?? null;
      useFreeUi.setState({ drawing: { from: start, to: to.at, over } });
      hint(over ? 'Release to join them' : joins ? 'Release on a shape to join them' : 'Release on a shape to join it, or here for a loose end');
    },
    end(p) {
      useFreeUi.setState({ drawing: null });
      const over = under(p.at);
      drawLine(from, over ? { shape: over.id } : p.at);
    },
  };
}

/** Move one end of a line. It follows the pointer as a loose end, and attaches when let go over a shape. */
export function moveEnd(line: string, which: LineEnd): Drag {
  const other = () => { const l = findShape(docOf('freeform'), line); return l && isLine(l) ? l[which === 'start' ? 'end' : 'start']?.shape : undefined; };
  return {
    start: () => history.begin(),
    move(to) {
      freeEnd(line, which, to.at);
      useFreeUi.setState({ drawing: null });
      hint(shapeUnder(to.at, other()) ? 'Release to attach it here' : null);
    },
    end(p) {
      const over = shapeUnder(p.at, other());
      if (over) attachEnd(line, which, over.id);
      history.end();
    },
  };
}

/** Move bend `index` of a line. `adding`: the bend doesn't exist yet, and is made where the drag starts. */
export function moveBend(line: string, index: number, adding: boolean): Drag {
  return {
    start: () => history.begin(),
    move(to) {
      const l = findShape(docOf('freeform'), line); if (!l || !isLine(l)) return;
      const bends = [...l.bends];
      if (adding) { bends.splice(index, 0, to.at); adding = false; } else bends[index] = to.at;
      setBends(line, bends);
    },
    end: () => history.end(),
  };
}

/** A selection box from `from`. `held`: it began with a press and hold, so it replaces the selection; otherwise it adds to it. */
export function selectionBox(from: Press, held: boolean): Drag {
  const base = held ? [] : selectedShapes(), origin = from.at;
  return {
    start() { if (held) { select(null); useFreeUi.setState({ hold: origin }); } },      // a ring shows where the hold began, until the box is dragged out
    move(to) {
      const box = { x: Math.min(origin.x, to.at.x), y: Math.min(origin.y, to.at.y), width: Math.abs(to.at.x - origin.x), height: Math.abs(to.at.y - origin.y) };
      useFreeUi.setState({ marquee: box });
      select({ type: 'shape', ids: [...new Set([...base, ...inBox(box)])] });
    },
    end: () => useFreeUi.setState({ marquee: null, hold: null }),
  };
}

const MIN = 16;
/**
 * A box after dragging one of its handles by dx, dy: the edges the handle touches move, the others stay. Edges land
 * on the grid; with Shift a corner keeps the box's proportions.
 */
function resized(b: Box, h: Handle, dx: number, dy: number, keep: boolean): Box {
  let left = b.x, top = b.y, right = b.x + b.width, bottom = b.y + b.height;
  if (h.includes('w')) left = Math.min(snap(left + dx), right - MIN);
  if (h.includes('e')) right = Math.max(snap(right + dx), left + MIN);
  if (h.includes('n')) top = Math.min(snap(top + dy), bottom - MIN);
  if (h.includes('s')) bottom = Math.max(snap(bottom + dy), top + MIN);
  if (keep && h.length === 2 && b.width && b.height) {
    // the larger change decides; the other side follows from the box's proportions
    const ratio = b.width / b.height, w = right - left, hh = bottom - top;
    if (w / ratio > hh) { const nh = w / ratio; if (h.includes('n')) top = bottom - nh; else bottom = top + nh; }
    else { const nw = hh * ratio; if (h.includes('w')) left = right - nw; else right = left + nw; }
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * What a selection box takes: every shape and line it touches, except a frame it doesn't wholly cover (dragging
 * a box inside a frame shouldn't take the frame). A grouped shape brings its whole group.
 */
const around = (points: Point[]): Box | undefined => {
  if (points.length < 2) return undefined;
  const xs = points.map(p => p.x), ys = points.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
};
function inBox(box: Box): string[] {
  const doc = docOf('freeform'), boxes = boxesOf(doc), hits: string[] = [];
  for (const s of doc.shapes) {
    // a line is where it is drawn (its kind may place it: a message between two lifelines)
    const b = isLine(s) ? around(drawnLine(doc, s, boxes).points) : boxes.get(s.id); if (!b) continue;
    const touches = b.x <= box.x + box.width && b.x + b.width >= box.x && b.y <= box.y + box.height && b.y + b.height >= box.y;
    const covers = b.x >= box.x && b.y >= box.y && b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height;
    if (isFrame(s.id) ? covers : touches) hits.push(...groupOf(s.id));
  }
  return [...new Set(hits)];
}
