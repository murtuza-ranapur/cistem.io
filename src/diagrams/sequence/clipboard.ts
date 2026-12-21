/**
 * Copy and paste in a sequence: the selection travels as the text format, so it pastes into any sequence and
 * reads in any text editor. Text, Mermaid and PlantUML from elsewhere paste too.
 */
import { blockEnd, parseSeq, printSeq, rowId, slugId, type Participant, type Row } from '../../domain/seq';
import { select } from '../../store/editor';
import { hint } from '../../store/ui';
import { participantShape, stepShapes } from '../../kinds/sequence/convert';
import { lifelinePlace, putIn, rowPlace } from '../../kinds/sequence/steps';
import { apply } from '../freeform/actions';
import { canvas, seqDoc } from './lens';
import { selectedParts, selectedRows } from './selection';

const MARK = '# cistem copy';

/** The selected lifeline, or the selected messages/notes/blocks (with the lifelines they use), as text. */
export function copySequence(): string | null {
  const d = seqDoc(), rowIds = selectedRows(d), partIds = selectedParts(d);
  if (!rowIds.length) {
    const chosen = d.participants.filter(x => partIds.includes(x.id));
    return chosen.length ? `${MARK}\n${printSeq({ participants: chosen, rows: [] })}` : null;
  }
  const ids = new Set(rowIds), take = new Set<number>();
  d.rows.forEach((r, i) => {
    if (!ids.has(r.id)) return;
    if (r.t === 'open') { for (let k = i, e = blockEnd(d.rows, i); k <= e; k++) take.add(k); }
    else if (r.t === 'msg' || r.t === 'note') take.add(i);
  });
  if (!take.size) return null;
  const rows = [...take].sort((a, b) => a - b).map(i => d.rows[i]);
  const used = new Set(rows.flatMap(r => (r.t === 'msg' ? [r.from, r.to] : r.t === 'note' ? r.over : [])));
  return `${MARK}\n${printSeq({ participants: d.participants.filter(p => used.has(p.id)), rows })}`;
}

/**
 * Paste rows below the selected row (after a selected block's end) or at the end, adding lifelines they need.
 * A lifeline pasted on its own is a new lifeline. False when the text has nothing for a sequence.
 */
export function pasteSequence(text: string): boolean {
  const p = parseSeq(text);
  if (p.errors.length) { hint(`Couldn't paste: line ${p.errors[0].line + 1} — ${p.errors[0].message}`, 2600); return true; }
  if (!p.doc.participants.length && !p.doc.rows.length) return false;
  const d = seqDoc();
  const alone = !p.doc.rows.length;
  const taken = d.participants.map(y => y.id), map: Record<string, string> = {}, added: Participant[] = [];
  for (const x of p.doc.participants) {
    if (!alone && taken.includes(x.id)) { map[x.id] = x.id; continue; }
    const id = taken.includes(x.id) ? slugId(x.id, taken) : x.id;
    taken.push(id); map[x.id] = id; added.push({ ...x, id });
  }
  const rows: Row[] = p.doc.rows.map(r => {
    const c = { ...r, id: rowId() } as Row;
    if (c.t === 'msg') { c.from = map[c.from] ?? c.from; c.to = map[c.to] ?? c.to; }
    if (c.t === 'note') c.over = c.over.map(o => map[o] ?? o);
    return c;
  });
  const after = selectedRows(d)[0], i = after ? d.rows.findIndex(r => r.id === after) : -1;
  const at = i < 0 ? d.rows.length : d.rows[i].t === 'open' ? blockEnd(d.rows, i) + 1 : i + 1;
  // new lifelines after the last one, then the rows where they go: each a whole set of shapes put on the canvas
  const now = canvas(), to = rowPlace(now, at);
  if (!apply(...(added.length ? [putIn(added.map(participantShape), lifelinePlace(now, d.participants.length))] : []), ...(rows.length ? [putIn(stepShapes(rows, to.parent), to)] : []))) return true;
  const newRows = rows.filter(r => r.t !== 'close' && r.t !== 'else').map(r => r.id);
  if (alone && added.length) select({ type: 'shape', ids: [added[0].id] });
  else if (newRows.length) select({ type: 'shape', ids: newRows });
  return true;
}
