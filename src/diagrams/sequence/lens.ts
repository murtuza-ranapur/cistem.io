/**
 * The open sequence canvas as participants and rows, for the screen that draws and edits it. The canvas is what
 * is stored; `changeSeq` edits through this view and writes the result back (src/kinds/sequence/merge.ts).
 */
import { produce } from 'immer';
import { brokenRules } from '../../core/rules';
import type { SeqDoc } from '../../domain/seq';
import { catalogueFor } from '../../kinds';
import { seqOf, withSequence } from '../../kinds/sequence/merge';
import { change } from '../../store/editor';
import { hint } from '../../store/ui';
import { docOf, useDoc } from '../shared';

export const seqDoc = (): SeqDoc => seqOf(docOf('sequence'));
export const useSeqDoc = (): SeqDoc => seqOf(useDoc('sequence'));

/** Change the open sequence. One undo step; refused, with a hint, if the canvas it makes breaks a rule. */
export function changeSeq(recipe: (doc: SeqDoc) => void): boolean {
  const canvas = docOf('sequence'), before = seqOf(canvas), after = produce(before, recipe);
  if (after === before) return true;
  const next = withSequence(canvas, after);
  const broken = brokenRules(next, catalogueFor(next));
  if (broken.length) { hint(broken[0].charAt(0).toUpperCase() + broken[0].slice(1), 2600); return false; }
  change('sequence', d => {
    d.shapes = next.shapes as typeof d.shapes;
    const draft = d as { uses?: unknown; notes?: unknown };
    if (next.uses) draft.uses = next.uses; else delete draft.uses;
    if (next.notes !== canvas.notes) { if (next.notes) draft.notes = next.notes; else delete draft.notes; }
  });
  return true;
}
