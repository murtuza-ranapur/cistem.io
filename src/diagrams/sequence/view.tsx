/**
 * The sequence as a view on the canvas screen: its drawing (Canvas.tsx) as the layer under the screen's own shapes,
 * and what a press on that drawing means.
 *
 * Where everything is drawn comes from the order of the sequence, so its gestures are about order: drag from one
 * lifeline to another to insert a message where you let go; drag a message, a note or a block's tab up or down to
 * move it (a note sideways too, across lifelines); drag a lifeline's head sideways to reorder the lifelines. A press
 * anywhere else (empty canvas, a frame, text, a sticky note) is the screen's, as on any canvas.
 */
import { editor, isSelected, selectOne, toggleSelected } from '../../store/editor';
import * as history from '../../store/history';
import { SEQ, HEAD_MIN, HEAD_MAX } from '../../domain/seq';
import { hint } from '../../store/ui';
import type { Drag, Press } from '../../input/intents';
import { kindViews, type KindHit, type KindView } from '../freeform/kindView';
import { geometry, indexAt, nearestLife } from './geometry';
import { seqUi, setDrag } from './state';
import { insertMessage, moveParticipant, moveRows, nameOf, spanOf, addParticipant } from './actions';
import { startEdit, startEditPart } from './edit';
import { seqDoc, changeSeq } from './lens';
import { Markers, SeqEmpty, SeqLayer, SeqOverlay } from './Canvas';

const seq = () => seqDoc();
const data = (t: Element, attr: string) => (t.closest(`[data-${attr}]`) as SVGElement | null)?.getAttribute(`data-${attr}`) ?? null;

/** What a press on the sequence landed on. */
type What =
  | { act: 'nudge'; id: string; dir: 'l' | 'r' }
  | { act: 'hresize'; id: string }
  | { act: 'nedge'; id: string; side: 'l' | 'r' }
  | { act: 'head'; id: string }
  | { act: 'row'; id: string }
  | { act: 'life'; id: string };
type SeqHit = KindHit & What;

/** A note's lifelines moved `by` places along (clamped at the ends, keeping its span). */
function shiftedOver(over: string[], by: number): string[] {
  const ids = seq().participants.map(p => p.id), at = over.map(o => ids.indexOf(o)).filter(i => i >= 0);
  if (!at.length) return over;
  const lo = Math.min(...at), hi = Math.max(...at), k = Math.max(-lo, Math.min(ids.length - 1 - hi, by));
  return at.map(i => ids[i + k]);
}
/** The column nearest x. */
const nearestCol = (x: number) => { const cols = geometry(seq()).cols; return cols.reduce((b, c, ci) => (Math.abs(c.x - x) < Math.abs(cols[b].x - x) ? ci : b), 0); };

/**
 * Two clicks on the same thing close together are a double click. The browser pairs them too, but a click that
 * re-draws what it landed on can stop it from doing so: this pairs them whatever is re-drawn.
 */
let lastClick = { key: '', t: 0, x: 0, y: 0 };
function secondClick(key: string, p: Press): boolean {
  const now = performance.now(), l = lastClick;
  if (l.key === key && now - l.t < 400 && Math.hypot(p.screen.x - l.x, p.screen.y - l.y) < 6) { lastClick = { key: '', t: 0, x: 0, y: 0 }; return true; }
  lastClick = { key, t: now, x: p.screen.x, y: p.screen.y };
  return false;
}

// ---------- the drags ----------

/** From a lifeline: a message from it, inserted at the row where it is let go, to the lifeline it is let go on. */
function drawMessage(from: Press, life: string): Drag {
  const start = { x: from.at.x, y: from.at.y };
  return {
    move(p) {
      const g = geometry(seq()), k = editor().view.k, was = seqUi().drag;
      if (!was?.moved && Math.hypot(p.at.x - start.x, p.at.y - start.y) < 6 / k) return;
      const to = nearestLife(g, p.at.x);
      hint(to ? (to === life ? 'Release to add a message to itself' : `Release to add a message ${nameOf(seq(), life)} → ${nameOf(seq(), to)}`) : 'Release on a lifeline');
      setDrag({ t: 'msg', from: life, x: p.at.x, y: start.y, to, at: indexAt(g, start.y), moved: true });
    },
    end() {
      const d = seqUi().drag; setDrag(null); hint(null);
      const ps = seq().participants;
      if (d?.t === 'msg' && d.moved && d.to && ps.some(p => p.id === life) && ps.some(p => p.id === d.to)) insertMessage(life, d.to, d.at, seqUi().tool);
    },
    click() { setDrag(null); selectOne('part', life); },
  };
}

/** A message, note or block moved up or down (a note sideways too); a click on it, twice, edits it. */
function moveRow(from: Press, id: string): Drag | null {
  const rows = seq().rows, i = rows.findIndex(r => r.id === id), span = i < 0 ? 0 : spanOf(rows, i);
  if (!span) return null;
  const y0 = from.at.y, x0 = rows[i].t === 'note' ? from.at.x : undefined;
  return {
    move(p) {
      const g = geometry(seq()), k = editor().view.k, was = seqUi().drag;
      const sideways = x0 !== undefined ? p.at.x - x0 : 0;
      if (!was?.moved && Math.abs(p.at.y - y0) < 6 / k && Math.abs(sideways) < 6 / k) return;
      const at = seq().rows.findIndex(r => r.id === id);
      // a note can also move sideways: by as many lifelines as the pointer has passed
      let shift = 0;
      if (x0 !== undefined) {
        if (g.cols.length) shift = nearestCol(p.at.x) - nearestCol(x0);
        const r = seq().rows[at];
        if (r?.t === 'note' && shift) { const names = shiftedOver(r.over, shift).map(o => nameOf(seq(), o)); hint(`${r.pos ? (r.pos === 'left' ? 'Left of' : 'Right of') : 'Over'} ${names.join(', ')}`); }
        else hint(null);
      }
      setDrag({ t: 'move', rowId: id, span, y0, y: p.at.y, at: indexAt(g, p.at.y, { from: at, span }), moved: true, ...(x0 !== undefined ? { x0, shift } : {}) });
    },
    end() {
      const d = seqUi().drag; setDrag(null); hint(null);
      if (d?.t !== 'move' || !d.moved) return;
      history.transaction(() => {
        if (d.shift) changeSeq(dd => { const x = dd.rows.find(q => q.id === id); if (x?.t === 'note') x.over = shiftedOver(x.over, d.shift!); });
        moveRows(id, span, d.at);   // does nothing when it stays put
        return true;
      });
    },
    click() { setDrag(null); if (secondClick('row:' + id, from)) startEdit(id); },
  };
}

/** A lifeline's head dragged sideways to another place among the lifelines; clicked twice, its name is edited. */
function moveHead(from: Press, pid: string): Drag {
  const x0 = from.at.x;
  return {
    move(p) {
      const k = editor().view.k, was = seqUi().drag;
      if (!was?.moved && Math.abs(p.at.x - x0) < 6 / k) return;
      const cols = geometry(seq()).cols, at = cols.findIndex(c => p.at.x < c.x);
      setDrag({ t: 'head', pid, x0, x: p.at.x, at: at < 0 ? cols.length : at, moved: true });
    },
    end() {
      const d = seqUi().drag; setDrag(null);
      if (d?.t !== 'head' || !d.moved) return;
      const i = seq().participants.findIndex(p => p.id === pid);
      moveParticipant(pid, d.at > i ? d.at - 1 : d.at);
    },
    click() { setDrag(null); if (secondClick('part:' + pid, from)) startEditPart(pid); },
  };
}

/** A selected head's right edge: drag to make it wider or narrower; double-click to fit the name again. */
let lastGrip = { id: '', t: 0 };
function resizeHead(from: Press, pid: string): Drag {
  const i = seq().participants.findIndex(x => x.id === pid), x0 = from.at.x, w0 = geometry(seq()).cols[i]?.w ?? SEQ.headW;
  let moved = false;
  return {
    move(p) {
      if (!moved && Math.abs(p.at.x - x0) < 3 / editor().view.k) return;
      if (!moved) { moved = true; history.begin(); }
      const width = Math.min(HEAD_MAX, Math.max(HEAD_MIN, Math.round((w0 + (p.at.x - x0) * 2) / 8) * 8));
      changeSeq(d => { const x = d.participants.find(q => q.id === pid); if (x) x.width = width; });
    },
    end() { if (moved) history.end(); },
    click() {
      const now = Date.now();
      if (lastGrip.id === pid && now - lastGrip.t < 350) { lastGrip = { id: '', t: 0 }; changeSeq(d => { const x = d.participants.find(q => q.id === pid); if (x) delete x.width; }); return; }
      lastGrip = { id: pid, t: now };
    },
  };
}

/** A selected note's left or right edge: drag to span more or fewer lifelines. */
function noteEdge(rowId: string, side: 'l' | 'r'): Drag {
  let moved = false;
  return {
    move(p) {
      const r = seq().rows.find(x => x.id === rowId), g = geometry(seq());
      if (r?.t !== 'note' || !g.cols.length) return;
      // the lifeline nearest the pointer becomes this end of the note's span
      const near = nearestCol(p.at.x), ids = g.cols.map(c => c.id), have = r.over.map(o => ids.indexOf(o)).filter(i => i >= 0);
      let lo = Math.min(...have), hi = Math.max(...have);
      if (side === 'l') lo = Math.min(near, hi); else hi = Math.max(near, lo);
      const over = ids.slice(lo, hi + 1);
      if (over.join() === r.over.join() && !r.pos) return;
      if (!moved) { moved = true; history.begin(); }
      changeSeq(d => { const x = d.rows.find(q => q.id === rowId); if (x?.t === 'note') { x.over = over; delete x.pos; } });
    },
    end() { if (moved) history.end(); },
  };
}

// ---------- the view ----------

export const sequenceView: KindView = {
  Layer: SeqLayer,
  defs: <Markers />,
  Empty: SeqEmpty,
  Overlay: SeqOverlay,
  handles: '[data-life],[data-head-resize],[data-note-edge],[data-nudge]',

  hit({ target }) {
    const own = (what: What, kind: KindHit['kind'], selected = false): SeqHit => ({ ...what, own: true, kind, selected });
    const head = data(target, 'head'), row = data(target, 'grip') ?? data(target, 'row');
    const nudge = data(target, 'nudge');
    if (head && nudge) return own({ act: 'nudge', id: head, dir: nudge as 'l' | 'r' }, 'handle');
    const grip = data(target, 'head-resize');
    if (grip) return own({ act: 'hresize', id: grip }, 'handle');
    const edge = data(target, 'note-edge');
    if (edge && row) return own({ act: 'nedge', id: row, side: edge as 'l' | 'r' }, 'handle');
    const sel = editor().selection;
    if (head) return own({ act: 'head', id: head }, 'item', isSelected(sel, 'part', head));
    if (row && seq().rows.some(r => r.id === row)) return own({ act: 'row', id: row }, 'item', isSelected(sel, 'row', row));
    const life = data(target, 'life');
    if (life) return own({ act: 'life', id: life }, 'handle');
    return null;
  },

  pick(p, hit) {
    const h = hit as SeqHit;
    if (h.act === 'head') { selectOne('part', h.id); return true; }
    if (h.act === 'row') {
      // shift-click builds a set of rows (to wrap in a block)
      if (p.shift) { toggleSelected('row', h.id); return false; }
      selectOne('row', h.id);
      return true;
    }
    return false;
  },

  drag(p, hit) {
    const h = hit as SeqHit;
    switch (h.act) {
      case 'nudge': {
        const i = seq().participants.findIndex(x => x.id === h.id);
        return { move() {}, end() {}, click() { moveParticipant(h.id, i + (h.dir === 'l' ? -1 : 1)); selectOne('part', h.id); } };
      }
      case 'hresize': return resizeHead(p, h.id);
      case 'nedge': return noteEdge(h.id, h.side);
      case 'head': return moveHead(p, h.id);
      case 'row': return moveRow(p, h.id);
      case 'life': return drawMessage(p, h.id);
    }
  },

  /** Double-click a label, a note, a guard or a name to edit it; double-click an empty sequence to start one. */
  doubleTap({ screen }) {
    if (seqUi().editing) return true;
    const t = document.elementFromPoint(screen.x, screen.y); if (!t) return false;
    const part = data(t, 'head');
    if (part) { startEditPart(part); return true; }
    const id = data(t, 'edit') ?? data(t, 'row') ?? data(t, 'grip');
    if (id) { startEdit(id); return true; }
    if (!t.closest('[data-shape]') && !seq().participants.length) { addParticipant(); return true; }
    return false;
  },
};

kindViews.sequence = sequenceView;
