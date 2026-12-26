/**
 * What a selected shape is to a sequence. Everything on a canvas is selected as a shape; a sequence's own tools
 * (its panel, its keys, its copy) ask here whether that shape is a lifeline or a row (a message, a note, a block
 * or one of its branches). A plain shape (text, a frame) is neither.
 */
import { oncePerObject } from '../../lib/remember';
import type { SeqDoc } from '../../domain/seq';
import { editor, type Selection } from '../../store/editor';
import { seqDoc } from './lens';

export type Part = 'part' | 'row';
const partsById = oncePerObject((doc: SeqDoc) => new Map<string, Part>([
  ...doc.participants.map(participant => [participant.id, 'part'] as const),
  ...doc.rows.filter(row => row.t !== 'close').map(row => [row.id, 'row'] as const),
]));
export function whatIs(doc: SeqDoc, id: string | null | undefined): Part | null {
  return (id && partsById(doc).get(id)) || null;
}
const ids = (s: Selection | null) => (s?.type === 'shape' ? s.ids : []);
/** The selected rows, and the selected lifelines (first chosen first). */
export const selectedRows = (d = seqDoc(), s = editor().selection): string[] => ids(s).filter(id => whatIs(d, id) === 'row');
export const selectedParts = (d = seqDoc(), s = editor().selection): string[] => ids(s).filter(id => whatIs(d, id) === 'part');
/** The first selected shape (the one the panel shows), when it is part of the sequence. */
export function primaryOf(d = seqDoc(), s = editor().selection): { what: Part; id: string } | null {
  const id = ids(s)[0], what = whatIs(d, id);
  return id && what ? { what, id } : null;
}
