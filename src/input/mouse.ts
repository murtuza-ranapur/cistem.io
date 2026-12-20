/**
 * The rules for a mouse (and a pen).
 *
 *   - press an item: it is selected at once, and dragging moves it
 *   - press a handle and drag: that handle's drag
 *   - drag empty canvas: the view moves; with Shift, a selection box (also when the drag starts inside a frame)
 *   - press and hold still on empty canvas (or inside a frame), then drag: a selection box
 *   - click empty canvas: nothing is selected
 */
import { Gesture, pan, type Hit, type Intents, type Press, type Rules } from './intents';

/** How far the pointer travels before a press becomes a drag, in pixels. */
const SLOP = 4;
/** How long a press is held still before it becomes a selection box, in milliseconds. */
export const HOLD_MS = 350;

export function mouseRules<H extends Hit>(to: Intents<H>): Rules {
  let on: Gesture | null = null, onEmpty: H | null = null, timer: number | undefined;
  /** Held still: what was going to be a pan (or moving a frame) becomes a selection box. */
  const hold = (p: Press) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => { if (on && !on.started && to.box) { onEmpty = null; on = new Gesture(to.box(p, true), p, 0, to, true); } }, HOLD_MS);
  };
  return {
    down(p) {
      to.press?.(p);
      const hit = to.hit(p);
      onEmpty = null;
      if (hit.kind === 'handle') { on = new Gesture(to.drag(p, hit), p, SLOP, to); return; }
      if (hit.kind === 'item') {
        // with Shift, a drag that starts inside a frame is a selection box, as on empty canvas; a click still picks the frame
        if (hit.holds && p.shift && to.box) { onEmpty = hit; on = new Gesture(to.box(p, false), p, SLOP, to); return; }
        if (!to.pick(p, hit)) return;
        on = new Gesture(to.drag(p, hit), p, SLOP, to);
        if (hit.holds) hold(p);
        return;
      }
      if (p.shift && to.box) { on = new Gesture(to.box(p, false), p, SLOP, to); return; }
      onEmpty = hit;
      on = new Gesture(pan(p), p, SLOP, to);
      hold(p);
    },
    move(p) {
      to.pointer?.(p, !!on);
      if (!on) return;
      on.move(p);
      if (on.started) clearTimeout(timer);
    },
    up(p) {
      clearTimeout(timer);
      const g = on; on = null;
      if (g && !g.up(p) && onEmpty) to.pick(p, onEmpty);             // a click on empty canvas
    },
    cancel() { clearTimeout(timer); on?.cancel(); on = null; },
  };
}
