/**
 * What a canvas is asked, in place of raw pointer events.
 *
 * The surface watches the pointer and works out what the hand is doing: a tap, a drag, a long press. It then asks
 * the canvas three things: what is under the press (`hit`), to select it (`pick`), and for the drag that starts
 * there (`drag`). Moving and zooming the view never reach a canvas: the surface does those itself.
 *
 * The rules that turn pointer events into these calls are in mouse.ts and touch.ts, and nowhere else. A canvas
 * never asks whether it is on a phone.
 */
import type { Point } from '../core/model';
import { editor, setView } from '../store/editor';

/** One moment of the pointer: where it is, on what, and with which keys held. */
export interface Press {
  /** Where, in the diagram's own units. */
  at: Point;
  /** Where, in pixels on the screen. */
  screen: Point;
  /** The element under it. */
  target: Element;
  shift: boolean;
  /** ⌘ or Ctrl. */
  mod: boolean;
}

/** What a press landed on. A canvas may add what it needs to remember until `drag`. */
export interface Hit {
  /** A handle (resize, a line's end, a dot to draw from), an item (a shape, a line), or nothing. */
  kind: 'handle' | 'item' | 'empty';
  /** An item that is already selected. */
  selected?: boolean;
  /** An item with room inside it (a frame): pressing and holding on it draws a selection box, as on empty canvas. */
  holds?: boolean;
}

/** A drag in progress. `start` is called once the pointer has really moved; then `move` many times; then `end`. */
export interface Drag {
  start?(): void;
  move(to: Press): void;
  end(at: Press): void;
  /** The pointer was pressed and let go without moving. */
  click?(): void;
}

export interface Intents<H extends Hit = Hit> {
  /** Called first on every press, before anything else. */
  press?(p: Press): void;
  hit(p: Press): H;
  /** Select what was pressed, as a click does; on empty canvas, select nothing. False: no drag should follow. */
  pick(p: Press, hit: H): boolean;
  /** The drag that starts here: a handle's, or moving what is selected. Null: there is nothing to drag. */
  drag(p: Press, hit: H): Drag | null;
  /** A selection box from here. `held`: it began with a press and hold, so it replaces the selection. */
  box?(p: Press, held: boolean): Drag | null;
  doubleTap?(p: Press): void;
  /** The pointer moved over the canvas (`dragging`: in the middle of a drag). */
  pointer?(p: Press, dragging: boolean): void;
  /** Something began or stopped being dragged, the view included. */
  busy?(on: boolean): void;
  /** Small things a finger is helped onto when it lands just beside them: a CSS selector. */
  handles?: string;
}

/** The rules for one kind of pointer. The surface feeds it presses; it calls the canvas. */
export interface Rules {
  down(p: Press): void;
  move(p: Press): void;
  up(p: Press): void;
  /** Stop whatever is going on: a second finger has come down. */
  cancel(): void;
}

/** A click: select, then let the drag that would have started know it was only a click. */
export function click<H extends Hit>(to: Intents<H>, p: Press, hit: H) {
  if (to.pick(p, hit)) to.drag(p, hit)?.click?.();
}

/** Dragging the view itself. */
export function pan(from: Press): Drag {
  const view = { ...editor().view };
  return { move: to => setView({ ...editor().view, x: view.x + to.screen.x - from.screen.x, y: view.y + to.screen.y - from.screen.y }), end: () => {} };
}

/**
 * A drag from the press that may start it to the end. Nothing happens until the pointer has moved `slop`
 * pixels: before that it is still a click. `now` starts it at once (a drag begun by a long press).
 */
export class Gesture {
  started = false;
  private last: Press;
  constructor(private drag: Drag | null, private from: Press, private slop: number, private to: Intents<any>, now = false) {
    this.last = from;
    if (now) this.begin();
  }
  private begin() { this.started = true; this.drag?.start?.(); this.to.busy?.(true); }
  move(p: Press) {
    this.last = p;
    if (!this.drag) return;
    if (!this.started) {
      if (Math.hypot(p.screen.x - this.from.screen.x, p.screen.y - this.from.screen.y) < this.slop) return;
      this.begin();
    }
    this.drag.move(p);
  }
  /** Let go. True: it was a drag; false: it never moved, so it was a click. */
  up(p: Press): boolean {
    if (!this.started) { this.drag?.click?.(); return false; }
    this.drag?.end(p); this.to.busy?.(false);
    return true;
  }
  /** Cut short: a drag under way ends where it had got to. */
  cancel() { if (this.started) { this.drag?.end(this.last); this.to.busy?.(false); } }
}
