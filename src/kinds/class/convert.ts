/** A class diagram as it is held today (src/domain/cls.ts) to a class canvas of the core model, and back. */
import { FORMAT_VERSION, isLine, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import type { CanvasNote } from '../../domain/notes';
import type { ClassBox, ClassDoc, Relation } from '../../domain/cls';
import { classes } from './index';

export type ClassCanvas = Canvas & { notes?: CanvasNote[] };
const kept = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;
/** Where a class that has not been placed yet is kept until Organise or the user places it. */
const UNPLACED = 'unplaced';

export function toCanvas(doc: ClassDoc, id: string): ClassCanvas {
  const shapes: Shape[] = doc.classes.map(c => {
    const at = doc.pos[c.name];
    return kept({
      id: c.name, definition: 'class-box', location: at ? { x: at.x, y: at.y } : { x: 0, y: 0 }, size: { width: 0, height: 0 }, label: c.name, notes: c.notes,
      properties: kept({ kind: c.kind, stereo: c.stereo, fields: c.fields, methods: c.methods, ...(at ? {} : { [UNPLACED]: true }) }),
    });
  });
  for (const r of doc.relations) shapes.push(kept<ConnectorShape>({
    id: r.id, definition: 'relation', location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, start: { shape: r.from }, end: { shape: r.to }, bends: [],
    label: r.label, startLabel: r.fromMult, endLabel: r.toMult, notes: r.notes, properties: { type: r.type },
  }));
  return { id, formatVersion: FORMAT_VERSION, kind: classes.id, shapes, ...(doc.notes && { notes: doc.notes }) };
}

export function toDoc(canvas: ClassCanvas): ClassDoc {
  const boxes: ClassBox[] = [], relations: Relation[] = [], pos: ClassDoc['pos'] = {};
  for (const s of canvas.shapes) {
    const p = s.properties ?? {};
    if (isLine(s)) { if (s.definition === 'relation' && s.start && s.end) relations.push(kept({ id: s.id, from: s.start.shape, to: s.end.shape, type: p.type, label: s.label, fromMult: s.startLabel, toMult: s.endLabel, notes: s.notes }) as Relation); }
    else if (s.definition === 'class-box') {
      if (!p[UNPLACED]) pos[s.id] = { x: s.location.x, y: s.location.y };
      boxes.push(kept({ name: s.id, kind: p.kind, stereo: p.stereo, fields: p.fields ?? [], methods: p.methods ?? [], notes: s.notes }) as ClassBox);
    }
  }
  return { classes: boxes, relations, pos, ...(canvas.notes && { notes: canvas.notes }) };
}
