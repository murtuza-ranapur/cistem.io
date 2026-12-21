/** Every change to a sequence diagram: adding lifelines, messages, notes and blocks, moving and removing them. */
import { balanced, blockEnd, rowId, slugId, BLOCK_KINDS, SEQ, type BlockKind, type MsgStyle, type Participant, type Row, type SeqDoc } from '../../domain/seq';
import { editor, select, selectOne, setView } from '../../store/editor';
import { getSurface } from '../../store/viewport';
import { hint } from '../../store/ui';
import { geometry } from './geometry';
import { useSeqUi } from './state';
import { attach, insert, putInside, remove, setLabel, setProperty, type Edit } from '../../core/edits';
import { isLine, shapeById } from '../../core/model';
import { participantShape, stepShape } from '../../kinds/sequence/convert';
import { lifelinePlace, moveTo, movesWith, putIn, rowPlace } from '../../kinds/sequence/steps';
import { removeNotes } from '../../notes/actions';
import * as history from '../../store/history';
import { apply, relabel, startLabel } from '../freeform/actions';
import { nodeOf, openLinkedSystem } from './linked';
import { canvas, editParts, makeSequence, seqDoc } from './lens';
import { primaryOf, selectedParts, selectedRows } from './selection';

const seq = () => seqDoc();
export const nameOf = (d: SeqDoc, pid: string) => d.participants.find(p => p.id === pid)?.name ?? pid;
/** How many rows a row carries when it moves: a block takes its whole body; markers inside can't move alone. */
export const spanOf = (rows: Row[], i: number) => (rows[i]?.t === 'open' ? blockEnd(rows, i) - i + 1 : rows[i]?.t === 'msg' || rows[i]?.t === 'note' ? 1 : 0);
/** Nesting depth before row i. */
export function depthOf(rows: Row[], i: number) { let d = 0; for (let k = 0; k < i; k++) { if (rows[k].t === 'open') d++; else if (rows[k].t === 'close') d--; } return d; }

/** Pan sideways just enough that world x (a lifeline) is in view, clear of the edges. */
export function revealX(x: number | undefined) {
  const svg = getSurface(); if (x === undefined || !svg) return;
  const v = editor().view, w = svg.getBoundingClientRect().width, sx = x * v.k + v.x, pad = SEQ.headW / 2 * v.k + 24;
  const dx = sx > w - pad ? w - pad - sx : sx < pad ? pad - sx : 0;
  if (dx) setView({ ...v, x: v.x + dx });
}

// ---------- lifelines ----------

/** Add a lifeline after the selected one (else at the end, or at `index`) and start naming it. */
export function addParticipant(name?: string, index?: number): Participant {
  const ps = seq().participants;
  const nm = name ?? `Participant ${ps.length + 1}`;
  const p: Participant = { id: slugId(nm, ps.map(x => x.id)), name: nm };
  const after = selectedParts()[0], at = index !== undefined ? Math.min(index, ps.length) : after ? ps.findIndex(x => x.id === after) + 1 : ps.length;
  apply(putIn([participantShape(p)], lifelinePlace(canvas(), at)));
  selectOne('shape', p.id);
  requestAnimationFrame(() => { revealX(geometry(seq()).colX[p.id]); startLabel(p.id); });
  return p;
}
/** Move lifeline `pid` to index `to`. */
export function moveParticipant(pid: string, to: number) {
  const ps = seq().participants, i = ps.findIndex(p => p.id === pid);
  if (i < 0 || to === i || to < 0 || to >= ps.length) return;
  apply(...moveTo(canvas(), pid, lifelinePlace(canvas(), to, pid)));
}
/** Change a lifeline's id (the name code uses), carrying its messages and notes with it. */
export function renameId(old: string, id: string, name?: string): boolean {
  const ps = seq().participants;
  if (id === old && !name) return true;
  if (!/^[A-Za-z_$][\w.$-]*$/.test(id) || ps.some(x => x.id === id && x.id !== old)) {
    hint(ps.some(x => x.id === id) ? `"${id}" is taken` : 'Ids are letters, digits, - _ . (no spaces)', 2000);
    return false;
  }
  const now = canvas(), shape = shapeById(now, old);
  if (!shape) return true;
  if (id === old) return apply(setLabel(old, name!));
  // a shape's id is not something an edit changes: the lifeline is put on the canvas again under its new id, where
  // it stood; everything that named the old one (a message's ends, a note over it) is pointed at the new; the old goes
  const edits: Edit[] = [insert([{ ...shape, id, ...(name && { label: name }) }], undefined, old)];
  for (const s of now.shapes) {
    if (isLine(s)) { for (const which of ['start', 'end'] as const) { const end = s[which]; if (end?.shape === old) edits.push(attach(s.id, which, { ...end, shape: id })); } }
    else if (s.definition === 'row-note' && Array.isArray(s.properties?.over) && (s.properties.over as string[]).includes(old)) edits.push(setProperty(s.id, 'over', (s.properties.over as string[]).map(o => (o === old ? id : o))));
  }
  if (!apply(...edits, remove(old))) return false;
  selectOne('shape', id);
  return true;
}
/** Link every unlinked lifeline to the component with its name (or id). */
export function linkByName() {
  const sys = openLinkedSystem(); if (!sys) return;
  editParts(seq().participants.flatMap(p => {
    if (nodeOf(p, sys)) return [];
    const n = sys.doc.nodes.find(x => x.name.toLowerCase() === p.name.toLowerCase() || x.name.toLowerCase() === p.id.toLowerCase());
    return n ? [[p.id, (q: Participant) => { q.ref = n.id; q.type = n.kind; }] as const] : [];
  }));
}

// ---------- rows ----------

/** Put a new step on the canvas so that it is row `at`. */
type Step = Exclude<Row, { t: 'close' }>;
function addStep(row: Step, at: number): boolean {
  const to = rowPlace(canvas(), at);
  return apply(putIn([stepShape(row, to.parent)], to));
}
/** Insert a message at row index `at`, select it and start typing its label. */
export function insertMessage(from: string, to: string, at: number, style: MsgStyle) {
  const r: Step = { t: 'msg', id: rowId(), from, to, label: '', style: from === to ? 'sync' : style };
  addStep(r, at);
  selectOne('shape', r.id);
  requestAnimationFrame(() => startLabel(r.id));
}
/**
 * Move the step `id` (the `span` rows from it: a block is its whole body) so it lands before what is now at row
 * `to`. It goes inside the block or branch that row is in; what is inside it comes along.
 */
export function moveRows(id: string, span: number, to: number) {
  const rows = seq().rows, from = rows.findIndex(r => r.id === id);
  if (from < 0 || span < 1 || (to >= from && to <= from + span)) return;
  const now = canvas();
  apply(...moveTo(now, id, rowPlace(now, to, movesWith(now, id))));
}
/** The selected rows as a range of indexes (a selected block header takes its whole block). */
function selectedRange(): [number, number] | null {
  const rows = seq().rows, ids = new Set(selectedRows());
  const idx = rows.map((r, i) => (ids.has(r.id) ? i : -1)).filter(i => i >= 0);
  if (!idx.length) return null;
  const lo = Math.min(...idx); let hi = Math.max(...idx);
  for (const i of idx) if (rows[i].t === 'open') hi = Math.max(hi, blockEnd(rows, i));
  return [lo, hi];
}
const DEFAULT_GUARD: Record<BlockKind, string> = { loop: 'for each item', opt: 'if needed', par: '', alt: 'condition' };
/** Wrap the selected rows in a block (or add an empty one) and start typing its guard. */
export function wrapInBlock(kind: BlockKind) {
  const range = selectedRange();
  const open: Row = { t: 'open', id: rowId(), kind, guard: DEFAULT_GUARD[kind] };
  const close: Row = { t: 'close', id: rowId() };
  const next = seq().rows.slice();
  if (range) { next.splice(range[1] + 1, 0, close); next.splice(range[0], 0, open); } else next.push(open, close);
  if (!balanced(next)) { hint('Select whole messages or blocks to wrap — a block can\'t start inside another and end outside it', 2600); return; }
  if (!makeSequence({ participants: seq().participants, rows: next })) return;
  selectOne('shape', open.id);
  requestAnimationFrame(() => startLabel(open.id));
}
/** A note after the selected row (over its lifelines), or over the selected lifeline. */
export function addNote() {
  const d = seq(), rows = d.rows, ps = d.participants;
  if (!ps.length) { hint('Add a participant first', 1600); return; }
  const s = primaryOf();
  let over = [ps[0].id], at = rows.length;
  if (s?.what === 'part') over = [s.id];
  const i = s?.what === 'row' ? rows.findIndex(r => r.id === s.id) : -1;
  if (i >= 0) {
    const r = rows[i];
    at = r.t === 'open' ? blockEnd(rows, i) + 1 : i + 1;
    if (r.t === 'msg') over = r.from === r.to ? [r.from] : [r.from, r.to];
  }
  const n: Step = { t: 'note', id: rowId(), over, text: '' };
  addStep(n, at);
  selectOne('shape', n.id);
  requestAnimationFrame(() => startLabel(n.id));
}
/** The reply to a call, right after it. */
export function addReply(callId: string) {
  const rows = seq().rows, i = rows.findIndex(x => x.id === callId), r = rows[i]; if (r?.t !== 'msg') return;
  const rep: Step = { t: 'msg', id: rowId(), from: r.to, to: r.from, label: '', style: 'reply' };
  addStep(rep, i + 1);
  selectOne('shape', rep.id);
  requestAnimationFrame(() => startLabel(rep.id));
}
/** Take a block away and keep what was in it: its branches go, and its steps stay where the block was. */
export function unwrap(openId: string) {
  const branches = canvas().shapes.filter(x => x.definition === 'branch' && x.parent === openId);
  apply(...branches.map(b => remove(b.id)), remove(openId));
  select(null);
}
/** A new branch (an "else"), at the end of its block. */
export function addBranch(openId: string) {
  apply(insert([stepShape({ t: 'else', id: rowId(), guard: '' }, openId)], openId));
}
/** Take one step away. What followed a branch joins what came before it: the branch before, or the block itself. */
export function removeRow(id: string) {
  const now = canvas(), shape = shapeById(now, id);
  if (!shape) return;
  if (shape.definition !== 'branch' || shape.parent === undefined) { apply(remove(id)); return; }
  const before = now.shapes.slice(0, now.shapes.indexOf(shape)).reverse().find(x => x.definition === 'branch' && x.parent === shape.parent);
  apply(...now.shapes.filter(x => x.parent === id).map(x => putInside(x.id, before?.id ?? shape.parent!)), remove(id));
}

// ---------- commands (Delete, ⌘D, ⌘A) ----------

// ---------- the rail's tools ----------

export const TOOL_NAMES = ['participant', 'sync', 'async', 'reply', 'note', ...BLOCK_KINDS] as const;
/** A rail tool (or its key): add a lifeline or note, wrap in a block, or pick the kind of message to draw. */
export function seqTool(name: string) {
  if (name === 'participant') { addParticipant(); return; }
  if (name === 'note') { addNote(); return; }
  if ((BLOCK_KINDS as string[]).includes(name)) { wrapInBlock(name as BlockKind); return; }
  if (name !== 'sync' && name !== 'async' && name !== 'reply') return;
  useSeqUi.setState({ tool: name });
  const id = selectedRows()[0], r = id ? seq().rows.find(x => x.id === id) : undefined;
  if (r?.t === 'msg' && r.style !== name) apply(setProperty(r.id, 'kind', name));
  else hint(`Drag from one lifeline to another to draw a${name === 'async' ? 'n async message' : name === 'reply' ? ' reply' : ' call'}`, 2000);
}

/** Markdown from a sticky as the plain text a note over lifelines holds. */
export const plainText = (md: string) => md
  .split('\n').map(l => l.replace(/^\s*(#{1,6}\s+|[-*]\s+\[[ xX]\]\s+|\[[ xX]\]\s+|[-*]\s+|\d+\.\s+|>\s?)/, '')
    .replace(/\*\*|__|==|~~|`/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trimEnd())
  .filter((l, i, a) => l || (i > 0 && i < a.length - 1)).join('\n').trim();

/** A sticky joins the flow: a note over the lifeline nearest its middle, at the row nearest its top. */
export function pinSticky(note: { id: string; x: number; y: number; w: number; text: string }): string | null {
  const d = seq();
  if (!d.participants.length) { hint('Add a participant first', 1600); return null; }
  const g = geometry(d), mid = note.x + note.w / 2;
  const col = g.cols.reduce((a, c) => Math.abs(c.x - mid) < Math.abs(a.x - mid) ? c : a, g.cols[0]);
  // after the last row that starts above the sticky; rows inside a block keep it inside
  let at = 0;
  for (const r of g.rows) if (r.y + r.h / 2 <= note.y) at = r.i + 1;
  const n: Step = { t: 'note', id: rowId(), over: [col.id], text: plainText(note.text) };
  // the note joins the order and the sticky goes: one step to undo
  if (!history.transaction(() => { const ok = addStep(n, at); if (ok) removeNotes([note.id]); return ok; })) return null;
  selectOne('shape', n.id);
  return n.id;
}

/**
 * Typing a lifeline's name where it is drawn: one still carrying its placeholder id ("participant-2") takes an
 * id from its first name, since that id is what the sequence's text calls it. Any other label is just set.
 */
relabel.sequence = (id, text) => {
  const p = seq().participants.find(x => x.id === id);
  if (!p || !text || text === p.name || !/^participant-\d+$/.test(p.id)) return undefined;
  return renameId(p.id, slugId(text, seq().participants.filter(x => x !== p).map(x => x.id)), text);
};
