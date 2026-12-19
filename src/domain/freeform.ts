/**
 * Free-form diagrams: a canvas of the new core model (src/core), inside the same file envelope as every other
 * kind of diagram. This is the join between the two: the app holds a core Canvas as the open document, and
 * every change to it goes through the core's edits and rules.
 */
import { emptyCanvas, FREEFORM, type Canvas } from '../core/model';
import { load, save } from '../core/file';
import { Refused } from '../core/edits';
import { catalogueFor } from '../kinds';
import type { CanvasNote } from './notes';

/** The open document: a core canvas. Sticky notes ride along as on every kind (the core keeps what it doesn't know). */
export type FreeDoc = Canvas & { notes?: CanvasNote[] };

const newId = () => Math.random().toString(36).slice(2, 10);
export const blankFree = (): FreeDoc => emptyCanvas('canvas-' + newId());

/** The model part of a free-form file: the canvas as the core saves it (its format version and kinds included). */
export function freeModel(doc: FreeDoc): Record<string, unknown> {
  const { notes: _notes, ...canvas } = doc;
  return { ...save(canvas, catalogueFor(canvas)) };
}

/** Read the model part back. Throws when it is not a canvas the core can open. */
export function readFreeModel(model: unknown): FreeDoc {
  const { notes: _notes, ...canvas } = (model && typeof model === 'object' ? model : {}) as Record<string, unknown>;
  // which shapes it may hold depends on its kind; a file from before kinds is free-form
  try { return load(JSON.stringify(canvas), catalogueFor({ kind: typeof canvas.kind === 'string' ? canvas.kind : FREEFORM })).canvas; }
  catch (e) { throw new Error(e instanceof Refused ? `Free-form diagram: ${e.message}` : 'Malformed free-form diagram'); }
}
