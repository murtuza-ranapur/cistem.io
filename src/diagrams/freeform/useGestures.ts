/**
 * Pointer gestures on the free-form canvas:
 *   - drag a shape (the whole selection), or pan the empty canvas
 *   - drag from a shape's dot to draw a line: onto a shape to join them, onto empty canvas for a loose end
 *   - on a selected line: drag an end onto a shape or off it, drag a bend, or drag the middle of a piece to add one
 *   - double-click a shape or a line to type its label; double-click a bend to remove it
 */
import { useRef } from 'react';
import { hasMod } from '../../lib/browser';
import { isLine, type Box, type Point, type Surface } from '../../core/model';
import type { LineEnd } from '../../core/geometry';
import { editor, select, makePrimary, setView } from '../../store/editor';
import * as history from '../../store/history';
import { toWorld } from '../../store/viewport';
import { hint } from '../../store/ui';
import { docOf } from '../shared';
import { apply, attachEnd, drawLine, freeEnd, groupOf, isWholeGroup, moves, movingWith, reparent, resizeTo, selectGroupOf, selectedShapes, setBends, startLabel, stopLabel } from './actions';
import { attachPoint } from '../../core/geometry';
import { boxesOf, connectableAt, findShape, frameAt, pointsOf, sideFacing, snap } from './model';
import { catalogue } from '../../domain/freeform';
const catalogueKind = (id: string) => catalogue.definitions[id];
import type { Handle } from './ShapeView';
import { pointer, useFreeUi } from './ui';

type Drag =
  | { t: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
  /** a selection box from `origin`; `base` is what was selected before it, when adding to the selection */
  | { t: 'marquee'; origin: Point; base: string[] }
  /**
   * `at` is where the dragged shape started; `done` is how far it has been moved so far. `before` is where
   * everything was drawn when the drag began (frames are judged by it), `moving` everything that moves along.
   */
  | { t: 'move'; ids: string[]; sx: number; sy: number; at: Point; done: Point; moved: boolean; before: Map<string, Box>; moving: Set<string>;
      /** a click (no drag) on a shape of the selected group picks this shape out of it */
      pickOut?: string }
  | { t: 'resize'; id: string; handle: Handle; sx: number; sy: number; start: Box; moved: boolean }
  | { t: 'draw'; from: string; side: Surface; start: Point; sx: number; sy: number; moved: boolean }
  | { t: 'end'; line: string; which: LineEnd; moved: boolean }
  /** dragging bend `index`; `adding` while the bend doesn't exist yet */
  | { t: 'bend'; line: string; index: number; adding: boolean; moved: boolean };

const shapeUnder = (p: Point, except?: string) => { const s = connectableAt(docOf('freeform'), p); return s && s.id !== except ? s : undefined; };

const HOLD_MS = 350;

export function useGestures() {
  const drag = useRef<Drag | null>(null);
  const holdTimer = useRef<number>(undefined);

  /** Press and hold still on empty canvas, then drag: a selection box. A quick drag still pans. */
  const holdToSelect = (origin: Point) => {
    clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      const g = drag.current;
      // on empty canvas, or on a frame's own empty space (a press on a frame that hasn't moved yet)
      const onFrame = g?.t === 'move' && !g.moved && g.ids.length === 1 && frameAtCheck(g.ids[0]);
      if (!g || !(g.t === 'pan' || onFrame) || g.moved) return;
      select(null);
      drag.current = { t: 'marquee', origin, base: [] };
      useFreeUi.setState({ hold: origin });
    }, HOLD_MS);
  };

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return;
    stopLabel();
    const t = ev.target as Element, p = toWorld(ev.clientX, ev.clientY);
    const capture = () => ev.currentTarget.setPointerCapture(ev.pointerId);
    const single = () => { const s = editor().selection; return s?.type === 'shape' && s.ids.length === 1 ? s.ids[0] : null; };

    const handle = t.closest<SVGElement>('[data-resize]')?.dataset.resize as Handle | undefined, picked = single();
    if (handle && picked) {
      const start = boxesOf(docOf('freeform')).get(picked); if (!start) return;
      capture(); drag.current = { t: 'resize', id: picked, handle, sx: p.x, sy: p.y, start, moved: false };
      return;
    }
    const port = t.closest<SVGElement>('[data-port]')?.dataset.port;
    if (port) {
      const [from, side] = port.split(':') as [string, Surface];
      const box = boxesOf(docOf('freeform')).get(from); if (!box) return;
      capture();
      drag.current = { t: 'draw', from, side, start: attachPoint(box, { shape: from, surface: side, position: 0.5 }), sx: ev.clientX, sy: ev.clientY, moved: false };
      return;
    }
    const line = single();
    const end = t.closest<SVGElement>('[data-end]')?.dataset.end as LineEnd | undefined;
    if (end && line) { capture(); drag.current = { t: 'end', line, which: end, moved: false }; return; }
    const bendAt = t.closest<SVGElement>('[data-bend]')?.dataset.bend;
    if (bendAt !== undefined && line) { capture(); drag.current = { t: 'bend', line, index: +bendAt, adding: false, moved: false }; return; }
    const addAt = t.closest<SVGElement>('[data-bend-add]')?.dataset.bendAdd;
    if (addAt !== undefined && line) { capture(); drag.current = { t: 'bend', line, index: +addAt, adding: true, moved: false }; return; }

    const hit = t.closest<SVGElement>('[data-shape]');
    if (hit) {
      const id = hit.dataset.shape!, doc = docOf('freeform'), shape = findShape(doc, id); if (!shape) return;
      const members = groupOf(id), was = selectedShapes();
      // Shift adds a shape (its whole group) to the selection, or takes it out
      if (ev.shiftKey) {
        const on = members.every(m => was.includes(m));
        select({ type: 'shape', ids: on ? was.filter(x => !members.includes(x)) : [id, ...was.filter(x => !members.includes(x)), ...members.filter(m => m !== id)] });
        return;
      }
      let pickOut: string | undefined;
      if (hasMod(ev as unknown as KeyboardEvent)) select({ type: 'shape', ids: [id] });                // ⌘/Ctrl-click: straight to the shape
      else if (members.length > 1 && isWholeGroup(was) && was.includes(id)) pickOut = id;               // its group is selected: a click picks it out
      else if (members.length > 1 && !was.includes(id)) selectGroupOf(id);                              // first click on a grouped shape: the group
      else makePrimary('shape', id);
      capture();
      const ids = selectedShapes();
      drag.current = { t: 'move', ids, sx: p.x, sy: p.y, at: { ...shape.location }, done: { x: 0, y: 0 }, moved: false, before: boxesOf(doc), moving: movingWith(ids), pickOut };
      if (frameAtCheck(id)) holdToSelect(p);           // press and hold inside a frame selects what is in it, as on empty canvas
      return;
    }
    capture();
    // Shift-drag on empty canvas: a selection box that adds to the selection
    if (ev.shiftKey) { drag.current = { t: 'marquee', origin: p, base: selectedShapes() }; return; }
    const v = editor().view;
    drag.current = { t: 'pan', sx: ev.clientX, sy: ev.clientY, vx: v.x, vy: v.y, moved: false };
    holdToSelect(p);
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current, p = toWorld(ev.clientX, ev.clientY);
    pointer.at = p;
    if (d && 'moved' in d && d.moved && !useFreeUi.getState().busy) useFreeUi.setState({ busy: true });
    if (!d) {
      // which shape's dots to show: the one under the pointer, or the one whose dot the pointer is on
      const onPort = (ev.target as Element).closest<SVGElement>('[data-port]')?.dataset.port?.split(':')[0];
      const hover = onPort ?? connectableAt(docOf('freeform'), p)?.id ?? null;
      if (hover !== useFreeUi.getState().hover) useFreeUi.setState({ hover });
      return;
    }
    if (d.t === 'pan') {
      const dx = ev.clientX - d.sx, dy = ev.clientY - d.sy;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true; clearTimeout(holdTimer.current);
      setView({ ...editor().view, x: d.vx + dx, y: d.vy + dy });
      return;
    }
    if (d.t === 'marquee') {
      const box = { x: Math.min(d.origin.x, p.x), y: Math.min(d.origin.y, p.y), width: Math.abs(p.x - d.origin.x), height: Math.abs(p.y - d.origin.y) };
      useFreeUi.setState({ marquee: box });
      select({ type: 'shape', ids: [...new Set([...d.base, ...inBox(box)])] });
      return;
    }
    if (d.t === 'draw') {
      if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 4) return;
      d.moved = true;
      const over = shapeUnder(p, d.from)?.id ?? null;
      useFreeUi.setState({ drawing: { from: d.start, to: p, over } });
      hint(over ? 'Release to join them' : 'Release on a shape to join it, or here for a loose end');
      return;
    }
    if (d.t === 'end') {
      // the end follows the pointer as a free end; it attaches when released over a shape
      if (!d.moved) { d.moved = true; history.begin(); }
      freeEnd(d.line, d.which, p);
      const line = findShape(docOf('freeform'), d.line), other = line && isLine(line) ? line[d.which === 'start' ? 'end' : 'start']?.shape : undefined;
      useFreeUi.setState({ drawing: null });
      hint(shapeUnder(p, other) ? 'Release to attach it here' : null);
      return;
    }
    if (d.t === 'bend') {
      const line = findShape(docOf('freeform'), d.line); if (!line || !isLine(line)) return;
      if (!d.moved) { d.moved = true; history.begin(); }
      const bends = [...line.bends];
      if (d.adding) { bends.splice(d.index, 0, p); d.adding = false; } else bends[d.index] = p;
      setBends(d.line, bends);
      return;
    }
    if (d.t === 'resize') {
      if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) < 3 / editor().view.k) return;
      if (!d.moved) { d.moved = true; history.begin(); }
      resizeTo(d.id, resized(d.start, d.handle, p.x - d.sx, p.y - d.sy, ev.shiftKey));
      return;
    }
    const dx = p.x - d.sx, dy = p.y - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4 / editor().view.k) return;
    if (!d.moved) { d.moved = true; clearTimeout(holdTimer.current); history.begin(); }            // the whole drag is one undo step
    // the frame it would land in, judged by where frames were before the drag
    const into = frameAt(docOf('freeform'), p, d.before, d.moving)?.id ?? null;
    if (into !== useFreeUi.getState().dropInto) useFreeUi.setState({ dropInto: into });
    // the dragged shape lands on the grid; the rest of the selection keeps its distance from it
    const want = { x: snap(d.at.x + dx) - d.at.x, y: snap(d.at.y + dy) - d.at.y };
    const step = { x: want.x - d.done.x, y: want.y - d.done.y };
    if (!step.x && !step.y) return;
    if (apply(...moves(d.ids, step.x, step.y))) d.done = want;
  };

  const onPointerUp = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current; drag.current = null;
    if (useFreeUi.getState().busy) useFreeUi.setState({ busy: false });
    if (!d) return;
    const p = toWorld(ev.clientX, ev.clientY);
    hint(null);
    clearTimeout(holdTimer.current);
    if (d.t === 'marquee') { useFreeUi.setState({ marquee: null, hold: null }); return; }
    if (d.t === 'pan') { if (!d.moved) select(null); return; }
    if (d.t === 'move' && !d.moved && d.pickOut) { select({ type: 'shape', ids: [d.pickOut] }); return; }
    if (d.t === 'draw') {
      useFreeUi.setState({ drawing: null });
      if (!d.moved) return;
      const over = shapeUnder(p, d.from), box = over && boxesOf(docOf('freeform')).get(over.id);
      // the end goes on the side that faces where the line comes from, so it never cuts through the shape
      drawLine(d.from, d.side, over && box ? { shape: over.id, side: sideFacing(box, d.start) } : p);
      return;
    }
    if (d.t === 'end') {
      if (!d.moved) return;
      const doc = docOf('freeform'), line = findShape(doc, d.line);
      if (line && isLine(line)) {
        const other = line[d.which === 'start' ? 'end' : 'start']?.shape, over = shapeUnder(p, other), box = over && boxesOf(doc).get(over.id);
        // the side that faces the line's previous point (its other end, or the nearest bend)
        const points = pointsOf(doc, line), from = d.which === 'start' ? points[1] : points[points.length - 2];
        if (over && box) attachEnd(d.line, d.which, over.id, sideFacing(box, from ?? p));
      }
      history.end();
      return;
    }
    if (d.t === 'move' && d.moved) {
      // what was dragged lands in the frame under the pointer, or in none; what is inside it comes along
      const doc = docOf('freeform'), into = frameAt(doc, p, d.before, d.moving)?.id ?? null;
      const top = [...d.moving].filter(id => { const s = findShape(doc, id); return s && !isLine(s) && !(s.parent && d.moving.has(s.parent)); });
      const edits = reparent(top, into);
      if (edits.length) apply(...edits);
      useFreeUi.setState({ dropInto: null });
    }
    if (d.moved) history.end();
  };

  const onDoubleClick = (ev: React.MouseEvent<SVGSVGElement>) => {
    const at = document.elementFromPoint(ev.clientX, ev.clientY) as Element | null;
    const bendAt = at?.closest<SVGElement>('[data-bend]')?.dataset.bend, line = editor().selection?.ids[0];
    if (bendAt !== undefined && line) {
      const l = findShape(docOf('freeform'), line);
      if (l && isLine(l)) setBends(line, l.bends.filter((_, i) => i !== +bendAt));
      return;
    }
    // the selected line's other handles sit on the line itself: double-clicking one is double-clicking the line
    if (line && at?.closest('[data-bend-add],[data-end]')) { startLabel(line); return; }
    const hit = at?.closest<SVGElement>('[data-shape]');
    if (hit) startLabel(hit.dataset.shape!);
  };

  return { onPointerDown, onPointerMove, onPointerUp, onDoubleClick };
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
function inBox(box: Box): string[] {
  const doc = docOf('freeform'), boxes = boxesOf(doc), hits: string[] = [];
  for (const s of doc.shapes) {
    const b = boxes.get(s.id); if (!b) continue;
    const touches = b.x <= box.x + box.width && b.x + b.width >= box.x && b.y <= box.y + box.height && b.y + b.height >= box.y;
    const covers = b.x >= box.x && b.y >= box.y && b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height;
    if (frameAtCheck(s.id) ? covers : touches) hits.push(...groupOf(s.id));
  }
  return [...new Set(hits)];
}
const frameAtCheck = (id: string) => { const s = findShape(docOf('freeform'), id); return !!s && !isLine(s) && !!catalogueKind(s.definition)?.canContain; };
