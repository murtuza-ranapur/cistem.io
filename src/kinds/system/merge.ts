/**
 * A system canvas read as the model the system screen, the load engine and the layout work on (components,
 * connections, environments, links), and that model written back into the canvas it came from. Everything on the
 * canvas that is not part of the system (text, a plain frame) is left as it was.
 */
import { isLine, type Shape } from '../../core/model';
import { adapterFor } from '../../core/kind';
import type { Doc } from '../../domain/model';
import { system } from './index';
import { toCanvas, toDoc, type SystemCanvas } from './convert';

/** Whether a shape is part of the system (a component, a connection, an environment, a link), not a plain shape. */
export const ofTheSystem = (s: Shape) => adapterFor(system, s.definition)?.behaviour !== undefined;

const views = new WeakMap<object, Doc>();
/** The system a canvas holds. The same canvas gives the same object, so nothing is worked out twice. */
export function sysOf(canvas: SystemCanvas): Doc {
  let doc = views.get(canvas);
  if (!doc) views.set(canvas, doc = toDoc(canvas));
  return doc;
}
/**
 * Say that `canvas` was made from `doc`. The screen then sees that very object, so what did not change in an edit
 * is the same object as before the edit, and what is worked out from it (load, boxes) is not worked out again.
 */
export const remember = (canvas: SystemCanvas, doc: Doc) => { views.set(canvas, doc); };

/** The canvas with its system made to match `doc`. */
export function withSystem<C extends SystemCanvas>(canvas: C, doc: Doc): C {
  const others = canvas.shapes.filter(s => !ofTheSystem(s));
  const { notes: _notes, ...rest } = canvas;
  // plain shapes first, then the system (environments before what is inside them), then any plain lines
  return { ...rest, shapes: [...others.filter(s => !isLine(s)), ...toCanvas(doc, canvas.id).shapes, ...others.filter(isLine)], ...(doc.notes?.length && { notes: doc.notes }) } as C;
}
