/** The free-form editor's own interface state: a label being typed in place, a line being drawn. */
import { create } from 'zustand';
import type { Box, Point } from '../../core/model';

interface FreeUi {
  /** The shape (or line) whose label is being typed. */
  editing: string | null;
  /** Which of that shape's texts: "label", or the name of one of its properties. */
  editingText: string;
  /** A line being dragged out of a shape's dot: where it starts, where the pointer is, and the shape it would join. */
  drawing: { from: Point; to: Point; over: string | null } | null;
  /** The shape under the pointer, whose dots are shown. */
  hover: string | null;
  /** The frame a dragged shape would land in, lit up while dragging. */
  dropInto: string | null;
  /** A selection box being dragged out, and where a press-and-hold began (shown as a ring until the drag). */
  marquee: Box | null;
  hold: Point | null;
  /** Something is being dragged (a shape, a handle, the view): the style toolbar steps out of the way. */
  busy: boolean;
  /**
   * The shapes being moved by a drag, and where each was drawn when it began. What is as big as its contents (an
   * environment) is drawn round where they were until they are let go, so it does not chase a shape pulled out of it.
   */
  moving: ReadonlyMap<string, Box> | null;
}

export const useFreeUi = create<FreeUi>(() => ({ editing: null, editingText: 'label', drawing: null, hover: null, dropInto: null, marquee: null, hold: null, busy: false, moving: null }));

/** Where the pointer last was on the canvas, in canvas units: where a pasted picture goes. Not state: nothing redraws for it. */
export const pointer: { at: Point | null } = { at: null };
