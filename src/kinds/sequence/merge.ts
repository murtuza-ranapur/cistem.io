/**
 * A sequence canvas read as participants and rows (the model the text format, the layout and the screen speak), and
 * rows written back into the canvas they came from. Everything on the canvas that is not part of the sequence (a
 * sticky note, text, a frame) is left as it was.
 */
import { isLine, type Shape } from '../../core/model';
import type { SeqDoc } from '../../domain/seq';
import { toCanvas, toDoc, type SequenceCanvas } from './convert';

const OF_THE_SEQUENCE = new Set(['participant', 'message', 'row-note', 'block', 'branch']);
const inSequence = (s: Shape) => OF_THE_SEQUENCE.has(s.definition);

const views = new WeakMap<object, SeqDoc>();
/** The participants and rows of a canvas. The same canvas gives the same object, so nothing is worked out twice. */
export function seqOf(canvas: SequenceCanvas): SeqDoc {
  let doc = views.get(canvas);
  if (!doc) views.set(canvas, doc = toDoc(canvas));
  return doc;
}

/** The canvas with its sequence made to match `doc`. */
export function withSequence<C extends SequenceCanvas>(canvas: C, doc: SeqDoc): C {
  const others = canvas.shapes.filter(s => !inSequence(s));
  // which system diagram it draws on, and its sticky notes, are part of what the sequence view can change
  const { uses: _was, notes: _notes, ...rest } = canvas;
  // frames and text first, then the sequence in its order, then any plain lines
  return { ...rest, shapes: [...others.filter(s => !isLine(s)), ...toCanvas(doc, canvas.id).shapes, ...others.filter(isLine)], ...(doc.uses && { uses: doc.uses }), ...(doc.notes?.length && { notes: doc.notes }) } as C;
}
