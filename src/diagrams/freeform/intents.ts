/**
 * What the free-form canvas does with a tap, a drag and a double tap: which thing a press landed on, how a click
 * selects, and which drag starts there. The drags themselves are in drags.ts; the rules for a mouse and for a
 * finger are shared by every canvas, in src/input.
 *
 *   - a shape or a line is selected by a click; Shift adds or removes it; a grouped shape brings its group
 *   - a selected shape or line shows its handles, and each handle has its own drag
 *   - double-tap a shape or a line to type its label; double-tap a bend to remove it
 */
import { textMarkAt } from './textMarks';
import { isLine, type Surface } from '../../core/model';
import type { LineEnd } from '../../core/geometry';
import type { Hit, Intents } from '../../input/intents';
import { kindViews, type KindHit, type KindView } from './kindView';
import { editor, makePrimary, select } from '../../store/editor';
import { hint } from '../../store/ui';
import { docOf } from '../shared';
import { groupOf, isWholeGroup, selectGroupOf, selectedShapes, setBends, startLabel, stopLabel } from './actions';
import { drawFrom, isFrame, moveBend, moveEnd, moveShapes, resizeShape, selectionBox } from './drags';
import { connectableAt, findShape, handlingFor, kindDrawn } from './model';
import type { Handle } from './ShapeView';
import { pointer, useFreeUi } from './ui';

/** What a press landed on: for a shape or a line, which one, and whether a click would pick it out of its selected group. */
interface FreeHit extends Hit { id?: string; pickOut?: boolean }

/** The one selected shape or line: the only one showing handles. */
const single = () => { const s = editor().selection; return s?.type === 'shape' && s.ids.length === 1 ? s.ids[0] : null; };
const on = (target: Element, attribute: string) => target.closest<SVGElement>(`[data-${attribute}]`)?.getAttribute('data-' + attribute) ?? undefined;

export const freeformIntents: Intents<FreeHit> = {
  handles: '[data-resize],[data-port],[data-end],[data-bend],[data-bend-add]',

  press: () => stopLabel(),

  hit({ target, shift, mod }) {
    if (on(target, 'port') || (single() && target.closest('[data-resize],[data-end],[data-bend],[data-bend-add]'))) return { kind: 'handle' };
    const id = on(target, 'shape');
    if (!id || !findShape(docOf('freeform'), id)) return { kind: 'empty' };
    const was = selectedShapes(), selected = was.includes(id);
    // pressing and holding inside a frame draws a selection box, unless the frame is one of several things selected (then it moves them)
    const holds = isFrame(id) && (!selected || was.length === 1);
    return { kind: 'item', id, selected, holds, pickOut: !shift && !mod && selected && groupOf(id).length > 1 && isWholeGroup(was) };
  },

  pick({ shift, mod }, hit) {
    const id = hit.id;
    if (!id) { select(null); return false; }
    const members = groupOf(id), was = selectedShapes();
    if (shift) {
      // Shift adds a shape (its whole group) to the selection, or takes it out
      const all = members.every(m => was.includes(m));
      select({ type: 'shape', ids: all ? was.filter(x => !members.includes(x)) : [id, ...was.filter(x => !members.includes(x)), ...members.filter(m => m !== id)] });
      return false;
    }
    if (mod) select({ type: 'shape', ids: [id] });                         // ⌘/Ctrl-click: straight to the shape
    else if (hit.pickOut) { /* its group is selected: a click picks it out, a drag moves the group */ }
    else if (members.length > 1 && !was.includes(id)) selectGroupOf(id);   // first click on a grouped shape: the group
    else makePrimary('shape', id);
    return true;
  },

  drag(p, hit) {
    const one = single(), t = p.target;
    const resize = on(t, 'resize'), port = on(t, 'port'), end = on(t, 'end'), bend = on(t, 'bend'), add = on(t, 'bend-add');
    const doc = docOf('freeform'), pressed = hit.id ? findShape(doc, hit.id) : undefined;
    // what its kind places by order (a lifeline, a message) is not moved to a place: a drag changes the order, which is the kind's to say
    if (pressed && !resize && !port && handlingFor(doc, pressed).move === 'order') return kindViews[doc.kind]?.reorder?.(p, pressed.id) ?? null;
    // a line its kind draws (a call) runs where the kind routes it: there is nothing of it to drag
    if (pressed && isLine(pressed) && kindDrawn(doc).has(pressed.id) && !port) return null;
    if (resize && one) return resizeShape(p, one, resize as Handle);
    if (port) { const [from, side] = port.split(':') as [string, Surface]; return drawFrom(from, side); }
    if (end && one) return moveEnd(one, end as LineEnd);
    if (bend !== undefined && one) return moveBend(one, +bend, false);
    if (add !== undefined && one) return moveBend(one, +add, true);
    return hit.id ? moveShapes(p, hit.id, !!hit.pickOut) : null;
  },

  box: selectionBox,

  doubleTap({ screen }) {
    const at = document.elementFromPoint(screen.x, screen.y), line = editor().selection?.ids[0];
    const bend = at && on(at, 'bend');
    if (bend !== undefined && bend !== null && line) {
      const l = findShape(docOf('freeform'), line);
      if (l && isLine(l)) setBends(line, l.bends.filter((_, i) => i !== +bend));
      return;
    }
    // the selected line's other handles sit on the line itself: double-clicking one is double-clicking the line
    if (line && at?.closest('[data-bend-add],[data-end]')) { startLabel(line); return; }
    // the text that was double-clicked, if what draws the shape marks its texts; else the shape's first, its name
    const id = at && on(at, 'shape');
    if (id) startLabel(id, textMarkAt(at)?.text);
  },

  pointer({ at, target }, dragging) {
    pointer.at = at;
    if (dragging) return;
    // which shape's dots to show: the one under the pointer, or the one whose dot the pointer is on
    const hover = on(target, 'port')?.split(':')[0] ?? connectableAt(docOf('freeform'), at)?.id ?? null;
    if (hover !== useFreeUi.getState().hover) useFreeUi.setState({ hover });
  },

  busy(now) {
    if (now !== useFreeUi.getState().busy) useFreeUi.setState({ busy: now });
    if (!now) hint(null);
  },
};

/**
 * The screen's intents with a kind's view in front: a press on the kind's own drawing is the kind's to handle, and
 * anything else (a frame, text, a plain line, empty canvas) is the screen's.
 */
export function withKind(screen: Intents<FreeHit>, view: KindView): Intents<FreeHit | KindHit> {
  const own = (hit: FreeHit | KindHit): hit is KindHit => 'own' in hit;
  return {
    ...screen,
    handles: [screen.handles, view.handles].filter(Boolean).join(','),
    hit: p => view.hit(p) ?? screen.hit(p),
    pick: (p, hit) => (own(hit) ? view.pick(p, hit) : screen.pick(p, hit)),
    drag: (p, hit) => (own(hit) ? view.drag(p, hit) : screen.drag(p, hit)),
    doubleTap: p => { if (!view.doubleTap?.(p)) screen.doubleTap?.(p); },
  };
}
