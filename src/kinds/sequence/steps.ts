/**
 * Where a lifeline or a step goes in a sequence canvas.
 *
 * A sequence keeps an order: the canvas's own list of shapes. The screen speaks of rows ("drop it at row 4"), read
 * from the canvas with the rows that end blocks among them; here a row number becomes what an edit needs: the
 * block or branch the step is inside, and the shape it goes before or after.
 */
import { insert, place, putInside, takeOut, type Edit } from '../../core/edits';
import { insideOf, shapeById, type Shape } from '../../core/model';
import type { SequenceCanvas } from './convert';
import { seqOf } from './merge';

const OF_THE_SEQUENCE = new Set(['participant', 'message', 'row-note', 'block', 'branch']);

export interface Place { parent?: string; before?: string; after?: string }

/**
 * Where a step goes to be row `at`. `besides`: shapes that are about to move, which it cannot go after.
 * Before a row that is a shape, it goes before that shape; at the end of a block, after everything in the block;
 * at the end of the sequence, after its last shape.
 */
export function rowPlace(canvas: SequenceCanvas, at: number, besides: ReadonlySet<string> = new Set()): Place {
  const rows = seqOf(canvas).rows, to = Math.max(0, Math.min(at, rows.length));
  const open: { block: string; branch?: string }[] = [];
  for (const r of rows.slice(0, to)) {
    if (r.t === 'open') open.push({ block: r.id });
    else if (r.t === 'else') { const o = open.at(-1); if (o) o.branch = r.id; }
    else if (r.t === 'close') open.pop();
  }
  const o = open.at(-1), parent = o && (o.branch ?? o.block), next = rows[to];
  if (next && next.t !== 'close') return { parent, before: next.id };
  if (o) return { parent, after: o.block };
  const last = [...canvas.shapes].reverse().find(s => OF_THE_SEQUENCE.has(s.definition) && !besides.has(s.id));
  return last ? { after: last.id } : {};
}

/** Where a lifeline goes to be the one at `index` (the lifeline `moving` is not counted). */
export function lifelinePlace(canvas: SequenceCanvas, index: number, moving?: string): Place {
  const others = canvas.shapes.filter(s => s.definition === 'participant' && s.id !== moving);
  if (index < others.length) return { before: others[Math.max(0, index)].id };
  if (others.length) return { after: others[others.length - 1].id };
  const first = canvas.shapes.find(s => OF_THE_SEQUENCE.has(s.definition) && s.id !== moving);
  return first ? { before: first.id } : {};
}

/** New shapes, put where `to` says. Those inside nothing of their own are inside what `to` says. */
export const putIn = (shapes: Shape[], to: Place): Edit => insert(shapes, to.after, to.before);

/** A shape already on the canvas, with what is inside it, moved to where `to` says. */
export function moveTo(canvas: SequenceCanvas, id: string, to: Place): Edit[] {
  const shape = shapeById(canvas, id);
  if (!shape) return [];
  const edits: Edit[] = [];
  if ((shape.parent ?? undefined) !== to.parent) edits.push(to.parent === undefined ? takeOut(id) : putInside(id, to.parent));
  if (to.before !== undefined) edits.push(place(id, { before: to.before }));
  else if (to.after !== undefined) edits.push(place(id, { after: to.after }));
  return edits;
}

/** The ids that move when a step moves: it, and everything inside it. */
export const movesWith = (canvas: SequenceCanvas, id: string): Set<string> => new Set([id, ...insideOf(canvas, id).map(s => s.id)]);
