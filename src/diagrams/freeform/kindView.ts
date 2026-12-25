/**
 * What a kind of canvas adds to the canvas screen when the shapes it arranges are drawn its own way.
 *
 * Most shapes are drawn one by one, from their outline or a renderer. A sequence is not like that: its lifelines run
 * the whole height of the diagram, activation bars stack on them, a block's label sits over everything inside it.
 * Nor is a system: a component's card shows the load it carries, and a connection's label what it calls. So a kind
 * can give the screen a layer that draws its own shapes (all those it arranges, and any others it says it draws),
 * and say what a press on that layer means. Everything else on the canvas (a frame, text, a sticky note, a plain
 * line) is drawn and handled by the screen as on any canvas.
 *
 * Keyed by the kind's id. A kind's screen code puts its view here (src/diagrams/sequence/view.tsx,
 * src/diagrams/system/view.tsx).
 */
import type { ComponentType, ReactNode } from 'react';
import type { Shape } from '../../core/model';
import type { Drag, Hit, Press } from '../../input/intents';

/** A press on the kind's own drawing: what it landed on, as the kind understands it. */
export interface KindHit extends Hit { own: true; [more: string]: unknown }

export interface KindView {
  /** Drawn under the screen's own shapes: everything the kind arranges, and whatever `draws` says. */
  Layer: ComponentType;
  /** Drawn over the screen's own shapes: what must not be hidden by them (a connection's label, a foreign key). */
  Top?: ComponentType;
  /** The shape drawn last, over the others, whatever its place in the order (the selected card, so nothing covers it). */
  onTop?(selected: string | null): string | null;
  /**
   * What hangs below its shapes, outside their boxes (a system card's drawer). Lines join a shape's bottom there.
   * `now`: how far below each; nothing when nothing hangs, and while something does, always the same function.
   * `subscribe`: told when that changes though the diagram has not, so the screen draws the lines again.
   */
  hangs?: { now(): ((shape: Shape) => number) | undefined; subscribe(changed: () => void): () => void };
  /** Lines the screen draws under every shape but a frame, whatever their place in the order (a system's calls run under its cards). */
  under?(shape: Shape): boolean;
  /** Shapes the layer draws though the kind does not arrange them: they stay where they are stored. */
  draws?(shape: Shape): boolean;
  /** Pictures pasted or dropped onto the canvas are the kind's, not new picture shapes (a system makes them a logo). */
  takesPictures?: boolean;
  /** The layer's handles (a CSS selector): a finger landing near one is taken to mean it. */
  handles?: string;
  /** SVG <defs> the layer needs (markers). */
  defs?: ReactNode;
  /** Shown over the canvas when the canvas is empty, in place of the screen's own empty state. */
  Empty?: ComponentType;
  /** HTML over the canvas: an inline editor. */
  Overlay?: ComponentType;
  /** What a press on the layer is. Null: it is not on the layer, and the screen handles it. */
  hit(p: Press): KindHit | null;
  /** Select what was pressed (a click). False: no drag follows. */
  pick(p: Press, hit: KindHit): boolean;
  /** The drag that starts here. */
  drag(p: Press, hit: KindHit): Drag | null;
  /**
   * The drag on a shape this kind places by its order (`handling.move` "order"), in place of the screen's move:
   * it changes the order. The screen has already selected the shape, as it does any.
   */
  reorder?(p: Press, id: string): Drag | null;
  /** A double tap. True when the kind handled it. */
  doubleTap?(p: Press): boolean;
}

export const kindViews: Record<string, KindView> = {};
