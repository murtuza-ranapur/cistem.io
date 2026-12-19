/**
 * What a kind of canvas adds to the canvas screen when the shapes it arranges are drawn its own way.
 *
 * Most shapes are drawn one by one, from their outline or a renderer. A sequence is not like that: its lifelines run
 * the whole height of the diagram, activation bars stack on them, a block's label sits over everything inside it.
 * So a kind can give the screen a layer that draws all the shapes it arranges, and say what a press on that layer
 * means. Everything else on the canvas (a frame, text, a sticky note, a plain line) is drawn and handled by the
 * screen as on any canvas.
 *
 * Keyed by the kind's id. A kind's screen code puts its view here (src/diagrams/sequence/view.tsx).
 */
import type { ComponentType, ReactNode } from 'react';
import type { Drag, Hit, Press } from '../../input/intents';

/** A press on the kind's own drawing: what it landed on, as the kind understands it. */
export interface KindHit extends Hit { own: true; [more: string]: unknown }

export interface KindView {
  /** Drawn under the screen's own shapes: everything the kind arranges. */
  Layer: ComponentType;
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
  /** A double tap. True when the kind handled it. */
  doubleTap?(p: Press): boolean;
}

export const kindViews: Record<string, KindView> = {};
