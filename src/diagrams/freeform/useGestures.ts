/**
 * Pointer gestures on the free-form canvas:
 *   - drag a shape (the whole selection), or pan the empty canvas
 *   - drag from a shape's dot to draw a line: onto a shape to join them, onto empty canvas for a loose end
 *   - on a selected line: drag an end onto a shape or off it, drag a bend, or drag the middle of a piece to add one
 *   - double-click a shape or a line to type its label; double-click a bend to remove it
 */
import { useRef } from 'react';
import { isLine, type Point, type Surface } from '../../core/model';
import type { LineEnd } from '../../core/geometry';
import { editor, select, makePrimary, toggleSelected, setView } from '../../store/editor';
import * as history from '../../store/history';
import { toWorld } from '../../store/viewport';
import { hint } from '../../store/ui';
import { docOf } from '../shared';
import { apply, attachEnd, drawLine, freeEnd, moves, selectedShapes, setBends, startLabel, stopLabel } from './actions';
import { attachPoint } from '../../core/geometry';
import { boxesOf, connectableAt, findShape, pointsOf, sideFacing, snap } from './model';
import { useFreeUi } from './ui';

type Drag =
  | { t: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
  /** `at` is where the dragged shape started; `done` is how far it has been moved so far. */
  | { t: 'move'; ids: string[]; sx: number; sy: number; at: Point; done: Point; moved: boolean }
  | { t: 'draw'; from: string; side: Surface; start: Point; sx: number; sy: number; moved: boolean }
  | { t: 'end'; line: string; which: LineEnd; moved: boolean }
  /** dragging bend `index`; `adding` while the bend doesn't exist yet */
  | { t: 'bend'; line: string; index: number; adding: boolean; moved: boolean };

const shapeUnder = (p: Point, except?: string) => { const s = connectableAt(docOf('freeform'), p); return s && s.id !== except ? s : undefined; };

export function useGestures() {
  const drag = useRef<Drag | null>(null);

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return;
    stopLabel();
    const t = ev.target as Element, p = toWorld(ev.clientX, ev.clientY);
    const capture = () => ev.currentTarget.setPointerCapture(ev.pointerId);
    const selectedLine = () => { const s = editor().selection; return s?.type === 'shape' && s.ids.length === 1 ? s.ids[0] : null; };

    const port = t.closest<SVGElement>('[data-port]')?.dataset.port;
    if (port) {
      const [from, side] = port.split(':') as [string, Surface];
      const box = boxesOf(docOf('freeform')).get(from); if (!box) return;
      capture();
      drag.current = { t: 'draw', from, side, start: attachPoint(box, { shape: from, surface: side, position: 0.5 }), sx: ev.clientX, sy: ev.clientY, moved: false };
      return;
    }
    const line = selectedLine();
    const end = t.closest<SVGElement>('[data-end]')?.dataset.end as LineEnd | undefined;
    if (end && line) { capture(); drag.current = { t: 'end', line, which: end, moved: false }; return; }
    const bendAt = t.closest<SVGElement>('[data-bend]')?.dataset.bend;
    if (bendAt !== undefined && line) { capture(); drag.current = { t: 'bend', line, index: +bendAt, adding: false, moved: false }; return; }
    const addAt = t.closest<SVGElement>('[data-bend-add]')?.dataset.bendAdd;
    if (addAt !== undefined && line) { capture(); drag.current = { t: 'bend', line, index: +addAt, adding: true, moved: false }; return; }

    const hit = t.closest<SVGElement>('[data-shape]');
    if (hit) {
      const id = hit.dataset.shape!;
      if (ev.shiftKey) { toggleSelected('shape', id); return; }
      makePrimary('shape', id);
      const shape = findShape(docOf('freeform'), id); if (!shape) return;
      capture();
      drag.current = { t: 'move', ids: selectedShapes(), sx: p.x, sy: p.y, at: { ...shape.location }, done: { x: 0, y: 0 }, moved: false };
      return;
    }
    capture();
    const v = editor().view;
    drag.current = { t: 'pan', sx: ev.clientX, sy: ev.clientY, vx: v.x, vy: v.y, moved: false };
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current, p = toWorld(ev.clientX, ev.clientY);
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
      d.moved = true;
      setView({ ...editor().view, x: d.vx + dx, y: d.vy + dy });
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
    const dx = p.x - d.sx, dy = p.y - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4 / editor().view.k) return;
    if (!d.moved) { d.moved = true; history.begin(); }            // the whole drag is one undo step
    // the dragged shape lands on the grid; the rest of the selection keeps its distance from it
    const want = { x: snap(d.at.x + dx) - d.at.x, y: snap(d.at.y + dy) - d.at.y };
    const step = { x: want.x - d.done.x, y: want.y - d.done.y };
    if (!step.x && !step.y) return;
    if (apply(...moves(d.ids, step.x, step.y))) d.done = want;
  };

  const onPointerUp = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const p = toWorld(ev.clientX, ev.clientY);
    hint(null);
    if (d.t === 'pan') { if (!d.moved) select(null); return; }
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
