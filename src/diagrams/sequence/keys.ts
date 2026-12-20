/** Sequence keys: Enter edits, ↑/↓ move rows, ←/→ move lifelines, P C A R N L pick tools, T copies as text. */
import { hasMod } from '../../lib/browser';
import { moveParticipant, moveRows, seqTool, spanOf } from './actions';
import { startEdit, startEditPart } from './edit';
import { seqDoc } from './lens';
import { copySequence } from './clipboard';
import { copyAsText } from '../../store/clipboard';
import { printSeq } from '../../domain/seq';
import { primaryOf } from './selection';

const TOOL_KEYS: Record<string, string> = { p: 'participant', c: 'sync', a: 'async', r: 'reply', n: 'note', l: 'loop' };
/** T: what is selected (or the whole sequence) as sequence text, to paste into a document or another tool. */
const asText = () => copyAsText(copySequence() ?? printSeq(seqDoc()));

export function seqKeydown(ev: KeyboardEvent): boolean {
  const d = seqDoc(), s = primaryOf(d), mod = hasMod(ev);
  if (ev.key === 'Enter' && s) { (s.what === 'row' ? startEdit : startEditPart)(s.id); return true; }
  // a sequence keeps an order, not positions: the arrows move a row up or down in it, a lifeline left or right
  if ((ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && s?.what === 'row') {
    const i = d.rows.findIndex(r => r.id === s.id), span = spanOf(d.rows, i);
    // stepping past a neighbouring block marker moves in or out of that block (allowed while it stays balanced)
    const to = ev.key === 'ArrowUp' ? i - 1 : i + span + 1;
    if (span && to >= 0 && to <= d.rows.length) moveRows(d.rows[i].id, span, to);
    return true;
  }
  if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && s?.what === 'part') {
    const i = d.participants.findIndex(p => p.id === s.id);
    moveParticipant(s.id, i + (ev.key === 'ArrowLeft' ? -1 : 1));
    return true;
  }
  if (!mod && !ev.altKey && ev.key.toLowerCase() === 't') { asText(); return true; }
  const tool = !mod && !ev.altKey ? TOOL_KEYS[ev.key.toLowerCase()] : undefined;
  if (tool) { seqTool(tool); return true; }
  return false;
}
