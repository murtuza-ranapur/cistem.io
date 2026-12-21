/**
 * The open sequence canvas, read and edited.
 *
 * The canvas of shapes is what is stored and what is edited: every change the sequence's tools make is said to
 * the core as edits (src/core/edits.ts), checked by its rules and one step to undo. Participants and rows
 * (`seqDoc`) are a way of reading the canvas, for the layout, the text and the panel; nothing is written back
 * from them.
 */
import { produce } from 'immer';
import { editsBetween, editsToMake } from '../../core/diff';
import { Refused, resize, type Edit } from '../../core/edits';
import type { Shape } from '../../core/model';
import type { Participant, Row, SeqDoc, SeqUses } from '../../domain/seq';
import { participantShape, stepShape, type SequenceCanvas } from '../../kinds/sequence/convert';
import { seqOf, withSequence } from '../../kinds/sequence/merge';
import { change } from '../../store/editor';
import { hint } from '../../store/ui';
import { apply } from '../freeform/actions';
import { docOf, useDoc } from '../shared';

/** The open sequence canvas. */
export const canvas = (): SequenceCanvas => docOf('sequence');
export const seqDoc = (): SeqDoc => seqOf(docOf('sequence'));
export const useSeqDoc = (): SeqDoc => seqOf(useDoc('sequence'));

type Step = Exclude<Row, { t: 'close' }>;

/**
 * The edits that change one lifeline or one step. `recipe` changes it as it is read (a participant, or a row);
 * what differs between its shape before and after is what is said. Nothing else about the shape is touched: its
 * place in the order, what it is inside, its group.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function partEdits(id: string, recipe: (part: any) => void): Edit[] {
  const now = canvas(), doc = seqOf(now), shape = now.shapes.find(s => s.id === id);
  if (!shape) return [];
  const lifeline = doc.participants.find(p => p.id === id);
  if (lifeline) {
    const next = produce(lifeline, recipe as (p: Participant) => void);
    if (next === lifeline) return [];
    // a head is as wide as the lifeline says and as tall as the canvas has it
    return editsBetween(participantShape(lifeline), participantShape(next))
      .map(e => (e.command === 'resize' ? resize(id, (e.values as { width: number }).width, shape.size.height) : e));
  }
  const row = doc.rows.find((r): r is Step => r.id === id && r.t !== 'close');
  if (!row) return [];
  const next = produce(row, recipe as (r: Step) => void);
  return next === row ? [] : editsBetween(stepShape(row, shape.parent), stepShape(next, shape.parent));
}
/** Change one lifeline or step: one undo step (or part of the transaction in progress). False when the core refuses it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const editPart = (id: string, recipe: (part: any) => void): boolean => apply(...partEdits(id, recipe));
/** Change several as one step. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const editParts = (changes: Iterable<readonly [string, (part: any) => void]>): boolean => apply(...[...changes].flatMap(([id, recipe]) => partEdits(id, recipe)));

/**
 * Make the whole sequence what `next` says: its text was retyped. Said as the edits between the shapes as they
 * are and as they should be, so what did not change is not touched.
 */
export function makeSequence(next: Pick<SeqDoc, 'participants' | 'rows'>): boolean {
  const now = canvas(), was = seqOf(now);
  let edits: Edit[];
  // what the shapes should be is worked out as before (`withSequence`: a shape keeps its group and the styles the
  // sequence does not read); saying it is the edits between them as they are and as they should be
  const ours = (s: Shape) => OF_THE_SEQUENCE.has(s.definition);
  const target = withSequence(now, { ...was, participants: next.participants, rows: next.rows }).shapes.filter(ours);
  try { edits = editsToMake(now, now.shapes.filter(ours), target); }
  catch (e) { if (!(e instanceof Refused)) throw e; hint(e.message.charAt(0).toUpperCase() + e.message.slice(1), 2600); return false; }
  return apply(...edits);
}
const OF_THE_SEQUENCE = new Set(['participant', 'message', 'row-note', 'block', 'branch']);

/** Which system diagram the sequence draws on. It is the canvas's, not a shape's, so it is not an edit of a shape. */
export function setUses(uses: SeqUses | null) {
  change('sequence', d => { const draft = d as { uses?: SeqUses }; if (uses) draft.uses = uses; else delete draft.uses; });
}
