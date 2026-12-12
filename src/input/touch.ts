/**
 * The rules for a finger. One finger has to both move things and move the view, so what is selected decides:
 *
 *   - tap: select what is under the finger (empty canvas: select nothing)
 *   - drag something that is selected, or one of its handles: it moves
 *   - drag anything else: the view moves, even when the finger started on a shape
 *   - press and hold a shape: it is selected and picked up, and moves with the finger
 *   - press and hold empty canvas (or inside a frame), then drag: a selection box
 *
 * Two fingers always move and zoom the view; the surface does that and calls `cancel` here first.
 */
import { click, Gesture, pan, type Hit, type Intents, type Press, type Rules } from './intents';
import { hint } from '../store/ui';

/** A finger wobbles: nothing is a drag until it has travelled this far, in pixels. */
const SLOP = 8;
/** How long a finger rests before it is a long press, in milliseconds. */
export const LONG_PRESS_MS = 400;
/** A finger landing this close to a handle (in pixels) is taken to mean the handle: on an item, and off one. */
const NEAR = { onItem: 16, off: 24 };

export function touchRules<H extends Hit>(to: Intents<H>): Rules {
  let from: Press | null = null, hit: H | null = null, on: Gesture | null = null, timer: number | undefined;
  const longPress = () => {
    if (!from || !hit || on) return;
    if (hit.kind === 'item' && !hit.holds) {
      // picked up: selected, and moving with the finger from now on
      if (!to.pick(from, hit)) return;
      on = new Gesture(to.drag(from, hit), from, 0, to, true);
      navigator.vibrate?.(10); hint('Drag to move it');
    } else if (hit.kind !== 'handle' && to.box) {
      on = new Gesture(to.box(from, true), from, 0, to, true);
      navigator.vibrate?.(10);
    }
  };
  return {
    down(p) {
      to.press?.(p);
      from = onHandle(p, to); hit = to.hit(from); on = null;
      clearTimeout(timer); timer = window.setTimeout(longPress, LONG_PRESS_MS);
    },
    move(p) {
      if (!from || !hit) return;
      to.pointer?.(p, true);
      if (!on) {
        if (Math.hypot(p.screen.x - from.screen.x, p.screen.y - from.screen.y) < SLOP) return;
        clearTimeout(timer);
        // what is selected moves; anything else, and the view moves
        const mine = hit.kind === 'handle' || (hit.kind === 'item' && hit.selected);
        on = new Gesture((mine && to.drag(from, hit)) || pan(from), from, 0, to, true);
      }
      on.move(p);
    },
    up(p) {
      clearTimeout(timer);
      if (on) { on.up(p); hint(null); }
      else if (from && hit && hit.kind !== 'handle') click(to, from, hit);
      from = hit = on = null;
    },
    cancel() { clearTimeout(timer); on?.cancel(); from = hit = on = null; },
  };
}

/**
 * A finger covers a handle it is aiming at, so a press just beside one is moved onto it. On an item the handle
 * must also be nearer than the item's own middle: zoomed far out, every handle of a small shape is within reach,
 * and a press in the middle of it still has to mean the shape.
 */
function onHandle(p: Press, to: Intents<any>): Press {
  if (!to.handles || p.target.closest(to.handles)) return p;
  const far = (r: DOMRect) => Math.hypot(r.left + r.width / 2 - p.screen.x, r.top + r.height / 2 - p.screen.y);
  let best: Element | null = null;
  let nearest = to.hit(p).kind === 'item' ? Math.min(NEAR.onItem, far(p.target.getBoundingClientRect())) : NEAR.off;
  for (const el of p.target.ownerDocument.querySelectorAll(to.handles)) {
    const d = far(el.getBoundingClientRect());
    if (d < nearest) { nearest = d; best = el; }
  }
  return best ? { ...p, target: best } : p;
}
