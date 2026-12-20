/** Sequence diagrams: who calls whom, in order. Lifelines can link to a system diagram's components for timings. */
import { timing, type SeqDoc } from '../../domain/seq';
import { emptyCanvas } from '../../core/model';
import { seqOf } from '../../kinds/sequence/merge';
import { seqToFile } from '../../domain/document';
import { animate } from '../../lib/browser';
import { fmtMs } from '../../lib/format';
import { editor, setView } from '../../store/editor';
import { getSurface, clearBox } from '../../store/viewport';
import type { DiagramModule, Verdict } from '../types';
import { freeform } from '../freeform';
import './view';
import { usePalette } from './Rail';
import { SeqPanel } from './Panel';
import { seqBounds } from './geometry';
import { linkedSystem, nodeOf } from './linked';
import { duplicateSelection } from './actions';
import { primaryOf, selectedRows } from './selection';
import { copySequence, pasteSequence } from './clipboard';
import { seqKeydown } from './keys';
import { seqDoc } from './lens';

/** The header: end-to-end time from the capacity model, coloured by the worst linked component. */
function verdict(d: SeqDoc): Verdict {
  const sys = linkedSystem(d), tm = sys && timing(d, sys.doc, sys.res);
  if (!sys || !tm?.linked) return { status: 'none', className: 'seqtime muted', text: d.uses ? 'Link lifelines to components for timings' : 'Sequence' };
  const rank = { ok: 0, warn: 1, crit: 2 } as const;
  let worst: 'ok' | 'warn' | 'crit' = 'ok', worstName = '';
  for (const p of d.participants) {
    const n = nodeOf(p, sys), r = n && sys.res.nodes[n.id];
    if (r && rank[r.status] > rank[worst]) { worst = r.status; worstName = n!.name; }
  }
  return {
    status: worst, className: 'seqtime', text: `End to end ~${fmtMs(tm.total)}`,
    detail: worst === 'ok' ? `from ${sys.title}` : `${worstName} ${worst === 'crit' ? 'overloaded' : 'running hot'}`,
  };
}

/** Sequences read top-down: pin the heads near the top and centre sideways, never zooming in past 100%. */
function fit(animated: boolean) {
  const svg = getSurface(); if (!svg) return;
  const r = svg.getBoundingClientRect(); if (!r.width) return;
  // top to bottom, only the part nothing floats over (a narrow screen's title and bottom bar)
  const clear = clearBox(), b = seqBounds(seqDoc());
  const k = Math.min(1, Math.max(0.4, Math.min((r.width - 60) / b.w, (clear.h - 40) / b.h)));
  const target = { k, x: Math.max(20, (r.width - b.w * k) / 2), y: clear.y + 14 }, from = editor().view;
  animate(animated ? 220 : 0, t => setView({ k: from.k + (target.k - from.k) * t, x: from.x + (target.x - from.x) * t, y: from.y + (target.y - from.y) * t }));
}

const shapes = freeform as unknown as DiagramModule<'sequence'>;

/**
 * The sequence screen is the canvas screen (src/diagrams/freeform) on a canvas of the sequence kind. A lifeline, a
 * message, a note and a block are shapes: the screen selects them, boxes them, deletes them and groups them as it
 * does any shape. What is here is what a sequence adds: its palette, panel, timings, its keys (the arrows change
 * the order), ⌘D on a message or a note (a copy right below it), and copy and paste as sequence text.
 */
export const sequence: DiagramModule<'sequence'> = {
  ...shapes,
  kind: 'sequence', label: 'sequence', untitled: 'Untitled sequence',
  blank: () => ({ ...emptyCanvas('canvas-' + Math.random().toString(36).slice(2, 10), 'sequence') }),
  toFile: (doc, meta) => seqToFile(doc, meta),
  usePalette,
  Panel: SeqPanel,
  barTools: ['participant', 'sync', 'sticky'],
  panelFor: sel => !!sel,
  // the header and fit-to-view think in rows and lifelines: they read the canvas as a sequence
  verdict: d => verdict(seqOf(d)),
  bounds: d => {
    const s = seqBounds(seqOf(d)), f = shapes.bounds(d);
    if (!f) return s;
    const x = Math.min(s.x, f.x), y = Math.min(s.y, f.y);
    return { x, y, w: Math.max(s.x + s.w, f.x + f.w) - x, h: Math.max(s.y + s.h, f.y + f.h) - y };
  },
  fit,
  // its keys first (Enter edits where it is drawn, the arrows change the order, a letter picks a tool), then the canvas screen's
  keydown: ev => seqKeydown(ev) || !!shapes.keydown?.(ev),
  // a message or a note is copied right below itself, in the order; anything else the canvas screen's way
  duplicate: () => (selectedRows().length ? duplicateSelection() : shapes.duplicate?.()),
  copy: () => (primaryOf() ? copySequence() : shapes.copy?.() ?? null),
  // shapes copied from a canvas are not sequence text: try them first
  paste: (text, at, repeat) => shapes.paste(text, at, repeat) || pasteSequence(text),
};
