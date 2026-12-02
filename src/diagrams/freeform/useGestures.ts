/**
 * Pointer gestures on the free-form canvas: drag shapes (the whole selection), pan the empty canvas,
 * double-click a shape to type its label.
 */
import { useRef } from 'react';
import { editor, select, makePrimary, toggleSelected, setView } from '../../store/editor';
import * as history from '../../store/history';
import { toWorld } from '../../store/viewport';
import { docOf } from '../shared';
import { apply, moves, selectedShapes, startLabel, stopLabel } from './actions';
import { findShape, snap } from './model';

type Drag =
  | { t: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
  /** `at` is where the dragged shape started; `done` is how far it has been moved so far. */
  | { t: 'move'; ids: string[]; sx: number; sy: number; at: { x: number; y: number }; done: { x: number; y: number }; moved: boolean };

export function useGestures() {
  const drag = useRef<Drag | null>(null);

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return;
    stopLabel();
    const hit = (ev.target as Element).closest<SVGElement>('[data-shape]'), p = toWorld(ev.clientX, ev.clientY);
    if (hit) {
      const id = hit.dataset.shape!;
      if (ev.shiftKey) { toggleSelected('shape', id); return; }
      makePrimary('shape', id);
      const shape = findShape(docOf('freeform'), id); if (!shape) return;
      ev.currentTarget.setPointerCapture(ev.pointerId);
      drag.current = { t: 'move', ids: selectedShapes(), sx: p.x, sy: p.y, at: { ...shape.location }, done: { x: 0, y: 0 }, moved: false };
      return;
    }
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const v = editor().view;
    drag.current = { t: 'pan', sx: ev.clientX, sy: ev.clientY, vx: v.x, vy: v.y, moved: false };
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current; if (!d) return;
    if (d.t === 'pan') {
      const dx = ev.clientX - d.sx, dy = ev.clientY - d.sy;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      setView({ ...editor().view, x: d.vx + dx, y: d.vy + dy });
      return;
    }
    const p = toWorld(ev.clientX, ev.clientY), dx = p.x - d.sx, dy = p.y - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4 / editor().view.k) return;
    if (!d.moved) { d.moved = true; history.begin(); }            // the whole drag is one undo step
    // the dragged shape lands on the grid; the rest of the selection keeps its distance from it
    const want = { x: snap(d.at.x + dx) - d.at.x, y: snap(d.at.y + dy) - d.at.y };
    const step = { x: want.x - d.done.x, y: want.y - d.done.y };
    if (!step.x && !step.y) return;
    if (apply(...moves(d.ids, step.x, step.y))) d.done = want;
  };

  const onPointerUp = () => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    if (d.t === 'pan') { if (!d.moved) select(null); return; }
    if (d.moved) history.end();
  };

  const onDoubleClick = (ev: React.MouseEvent<SVGSVGElement>) => {
    const hit = (document.elementFromPoint(ev.clientX, ev.clientY) as Element | null)?.closest<SVGElement>('[data-shape]');
    if (hit) startLabel(hit.dataset.shape!);
  };

  return { onPointerDown, onPointerMove, onPointerUp, onDoubleClick };
}
