/**
 * A sequence canvas read as participants and rows (the model the text format, the layout and the screen speak), and
 * rows written back into the canvas they came from. Everything on the canvas that is not part of the sequence (a
 * sticky note, text, a frame) is left as it was.
 */
import { oncePerObject } from '../../lib/remember';
import { isLine, type ConnectorShape, type Shape } from '../../core/model';
import type { SeqDoc } from '../../domain/seq';
import { toCanvas, toDoc, type SequenceCanvas } from './convert';

const OF_THE_SEQUENCE = new Set(['participant', 'message', 'row-note', 'block', 'branch']);
const inSequence = (s: Shape) => OF_THE_SEQUENCE.has(s.definition);

const readOnce = oncePerObject((canvas: SequenceCanvas) => toDoc(canvas));
/** The participants and rows of a canvas. The same canvas gives the same object, so nothing is worked out twice. */
export function seqOf(canvas: SequenceCanvas): SeqDoc {
  return readOnce(canvas);
}

/** The style fields the sequence itself reads and writes; any other a shape has is the canvas's and is kept. */
const OWN_STYLE = new Set(['fillColor', 'lineDash', 'lineColor', 'bold']);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The canvas with its sequence made to match `doc`. Only what the sequence holds changes: a shape keeps what the
 * canvas knows about it and the sequence does not (its group, its other styles), plain shapes are left as they
 * are, and a shape that comes out the same is the same object.
 */
export function withSequence<C extends SequenceCanvas>(canvas: C, doc: SeqDoc): C {
  const before = new Map(canvas.shapes.map(s => [s.id, s]));
  const made = toCanvas(doc, canvas.id).shapes.map(f => {
    const was = before.get(f.id);
    if (!was || !inSequence(was)) return f;
    const next: Shape = { ...f };
    if (was.groupId !== undefined) next.groupId = was.groupId;
    const others = Object.fromEntries(Object.entries(was.style ?? {}).filter(([k]) => !OWN_STYLE.has(k)));
    if (Object.keys(others).length) next.style = { ...others, ...f.style };
    return same(next, was) ? was : next;
  });
  const now = new Set(made.map(s => s.id));
  // a plain line that was attached to a part that is gone is let go of it, where that part was drawn
  const others = canvas.shapes.filter(s => !inSequence(s)).map(s => {
    if (!isLine(s)) return s;
    let out: Shape = s;
    for (const which of ['start', 'end'] as const) {
      const line = out as ConnectorShape, to = line[which];
      if (!to || now.has(to.shape) || !before.get(to.shape) || !inSequence(before.get(to.shape)!)) continue;
      const { [which]: _gone, ...rest } = line;
      out = { ...rest, [`${which}Location`]: { x: 0, y: 0 } } as Shape;
    }
    return out;
  });
  // which system diagram it draws on, and its sticky notes, are part of what the sequence view can change
  const { uses: _was, notes: _notes, ...rest } = canvas;
  // frames and text first, then the sequence in its order, then any plain lines
  const shapes = [...others.filter(s => !isLine(s)), ...made, ...others.filter(isLine)];
  const unchanged = shapes.length === canvas.shapes.length && shapes.every((s, i) => s === canvas.shapes[i]);
  return { ...rest, shapes: unchanged ? canvas.shapes : shapes, ...(doc.uses && { uses: doc.uses }), ...(doc.notes?.length && { notes: doc.notes }) } as C;
}
