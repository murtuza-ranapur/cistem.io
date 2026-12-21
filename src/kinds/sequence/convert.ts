/** A sequence diagram as it is held today (src/domain/seq.ts) to a sequence canvas of the core model, and back. */
import { FORMAT_VERSION, isLine, shapeById, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import type { CanvasNote } from '../../domain/notes';
import type { Participant, Row, SeqDoc, SeqUses } from '../../domain/seq';
import { sequence } from './index';

/** The system diagram a sequence draws on rides along, as sticky notes do, until references carry it. */
export type SequenceCanvas = Canvas & { notes?: CanvasNote[]; uses?: SeqUses };

const kept = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;
const tidy = <S extends Shape>(s: S): S => { if (s.style && !Object.keys(s.style).length) delete s.style; if (s.properties && !Object.keys(s.properties).length) delete s.properties; return s; };
const nowhere = { location: { x: 0, y: 0 }, size: { width: 0, height: 0 } };
/** The id of the row that ends a block. A canvas has no such row: the block ends where its contents do. */
export const endOf = (blockId: string) => `${blockId}.end`;

/** A lifeline as its shape. */
export const participantShape = (p: Participant): Shape => tidy(kept({
  id: p.id, definition: 'participant', location: { x: 0, y: 0 }, size: { width: p.width ?? 0, height: 0 }, label: p.name, notes: p.notes, logo: p.logo,
  properties: kept({ type: p.type, ref: p.ref }), style: kept({ fillColor: p.color, lineDash: p.border }),
}));

/** One row as its shape, inside `parent`. The row that ends a block has no shape. */
export function stepShape(r: Exclude<Row, { t: 'close' }>, parent?: string): Shape {
  if (r.t === 'msg') return tidy(kept<ConnectorShape>({
    id: r.id, definition: 'message', ...nowhere, start: { shape: r.from }, end: { shape: r.to }, bends: [], label: r.label || undefined, parent,
    properties: { kind: r.style }, style: kept({ lineColor: r.color, bold: r.bold }),
  }));
  if (r.t === 'note') return tidy(kept({ id: r.id, definition: 'row-note', ...nowhere, parent, properties: kept({ text: r.text, over: r.over, pos: r.pos }) }));
  if (r.t === 'open') return tidy(kept({ id: r.id, definition: 'block', ...nowhere, parent, properties: { kind: r.kind, guard: r.guard }, style: kept({ lineColor: r.color }) }));
  return kept({ id: r.id, definition: 'branch', ...nowhere, parent, properties: { guard: r.guard } });
}

/** Rows as their shapes, in order. Rows outside every block of theirs are inside `parent` (a block, or a branch of one). */
export function stepShapes(rows: Row[], parent?: string): Shape[] {
  const shapes: Shape[] = [];
  /** What a row is inside, innermost last: a block, and after an else, the branch within it. */
  const open: { block: string; branch?: string }[] = [];
  const inside = () => { const o = open.at(-1); return o ? o.branch ?? o.block : parent; };
  for (const r of rows) {
    if (r.t === 'close') { open.pop(); continue; }
    if (r.t === 'else') { const o = open.at(-1); if (!o) continue; shapes.push(stepShape(r, o.block)); o.branch = r.id; continue; }
    shapes.push(stepShape(r, inside()));
    if (r.t === 'open') open.push({ block: r.id });
  }
  return shapes;
}

export function toCanvas(doc: SeqDoc, id: string): SequenceCanvas {
  const shapes = [...doc.participants.map(participantShape), ...stepShapes(doc.rows)];
  return { id, formatVersion: FORMAT_VERSION, kind: sequence.id, shapes, ...(doc.notes && { notes: doc.notes }), ...(doc.uses && { uses: doc.uses }) };
}

export function toDoc(canvas: SequenceCanvas): SeqDoc {
  const participants: Participant[] = [], rows: Row[] = [], open: string[] = [];
  /** The blocks a shape is inside, outermost first. A branch is part of its block. */
  const blocksOf = (s: Shape): string[] => {
    const out: string[] = [];
    for (let p = s.parent && shapeById(canvas, s.parent), guard = 0; p && guard < 64; p = p.parent && shapeById(canvas, p.parent), guard++) if (p.definition === 'block') out.unshift(p.id);
    return out;
  };
  /** End the blocks that the next row is no longer inside. */
  const closeDownTo = (inside: string[]) => { while (open.length && open.at(-1) !== inside[open.length - 1]) rows.push({ t: 'close', id: endOf(open.pop()!) }); };
  for (const s of canvas.shapes) {
    const p = s.properties ?? {}, style = s.style ?? {};
    if (s.definition === 'participant') { participants.push(kept({ id: s.id, name: s.label ?? '', type: p.type, ref: p.ref, notes: s.notes, color: style.fillColor, border: style.lineDash, logo: s.logo, width: s.size.width || undefined }) as Participant); continue; }
    if (!['message', 'row-note', 'block', 'branch'].includes(s.definition)) continue;
    closeDownTo(blocksOf(s));
    if (isLine(s)) { if (s.start && s.end) rows.push(kept({ t: 'msg', id: s.id, from: s.start.shape, to: s.end.shape, label: s.label ?? '', style: p.kind, color: style.lineColor, bold: style.bold }) as Row); }
    else if (s.definition === 'row-note') rows.push(kept({ t: 'note', id: s.id, over: p.over, text: p.text ?? '', pos: p.pos }) as Row);
    else if (s.definition === 'block') { rows.push(kept({ t: 'open', id: s.id, kind: p.kind, guard: p.guard ?? '', color: style.lineColor }) as Row); open.push(s.id); }
    else rows.push({ t: 'else', id: s.id, guard: String(p.guard ?? '') });
  }
  closeDownTo([]);
  return { participants, rows, ...(canvas.uses && { uses: canvas.uses }), ...(canvas.notes && { notes: canvas.notes }) };
}
