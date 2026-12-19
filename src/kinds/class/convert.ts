/** A class diagram as it is held today (src/domain/cls.ts) to a class canvas of the core model, and back. */
import { FORMAT_VERSION, isLine, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import type { CanvasNote } from '../../domain/notes';
import type { ClassBox, ClassDoc, Relation, RelType } from '../../domain/cls';
import type { Style } from '../../core/style';
import { classes } from './index';

export type ClassCanvas = Canvas & { notes?: CanvasNote[] };
const kept = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;
/** Where a class that has not been placed yet is kept until Organise or the user places it. */
const UNPLACED = 'unplaced';

/** How each type of relation is drawn, as style on its line: UML's ends and dashes. */
export const LOOK: Record<RelType, Style> = {
  inherit: { endMarker: 'triangle' },
  implement: { endMarker: 'triangle', lineDash: 'dashed' },
  composition: { startMarker: 'filled-diamond', endMarker: 'none' },
  aggregation: { startMarker: 'diamond', endMarker: 'none' },
  assoc: { endMarker: 'open-arrow' },
  depend: { endMarker: 'open-arrow', lineDash: 'dashed' },
};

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
    label: r.label, startLabel: r.fromMult, endLabel: r.toMult, notes: r.notes, properties: { type: r.type }, style: { ...LOOK[r.type] },
  }));
  // relations run at right angles, as a class diagram is read
  return { id, formatVersion: FORMAT_VERSION, kind: classes.id, style: { route: 'elbow' }, shapes, ...(doc.notes && { notes: doc.notes }) };
}

export function toDoc(canvas: ClassCanvas): ClassDoc {
  const boxes: ClassBox[] = [], relations: Relation[] = [], pos: ClassDoc['pos'] = {};
  /** A class is known by its name, which is its shape's label. */
  const nameOf = new Map(canvas.shapes.filter(s => s.definition === 'class-box').map(s => [s.id, s.label ?? s.id]));
  for (const s of canvas.shapes) {
    const p = s.properties ?? {};
    if (isLine(s)) {
      const from = s.start && nameOf.get(s.start.shape), to = s.end && nameOf.get(s.end.shape);
      if (s.definition === 'relation' && from && to) relations.push(kept({ id: s.id, from, to, type: p.type, label: s.label, fromMult: s.startLabel, toMult: s.endLabel, notes: s.notes }) as Relation);
    } else if (s.definition === 'class-box') {
      const name = nameOf.get(s.id)!;
      if (!p[UNPLACED]) pos[name] = { x: s.location.x, y: s.location.y };
      boxes.push(kept({ name, kind: p.kind, stereo: p.stereo, fields: p.fields ?? [], methods: p.methods ?? [], notes: s.notes }) as ClassBox);
    }
  }
  return { classes: boxes, relations, pos, ...(canvas.notes && { notes: canvas.notes }) };
}
