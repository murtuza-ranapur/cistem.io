/** A class diagram as it is held today (src/domain/cls.ts) to a class canvas of the core model, and back. */
import { FORMAT_VERSION, isLine, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import type { CanvasNote } from '../../domain/notes';
import type { ClassBox, ClassDoc, Relation } from '../../domain/cls';
import { classes } from './index';

export type ClassCanvas = Canvas & { notes?: CanvasNote[] };
const kept = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;
/** Where a class that has not been placed yet is kept until Organise or the user places it. */
const UNPLACED = 'unplaced';

/** A class as its shape, at `at` (or, without a place, kept aside until Organise or the user places it). */
export const classShape = (c: ClassBox, at: { x: number; y: number } | undefined, id = c.name): Shape => kept({
  id, definition: 'class-box', location: at ? { x: at.x, y: at.y } : { x: 0, y: 0 }, size: { width: 0, height: 0 }, label: c.name, notes: c.notes,
  properties: kept({ kind: c.kind, stereo: c.stereo, fields: c.fields, methods: c.methods, ...(at ? {} : { [UNPLACED]: true }) }),
});
/** A relation as its line, between the shapes of its two classes (`idOf` a class's name: its shape's id). */
export const relationShape = (r: Relation, idOf: (name: string) => string = n => n): ConnectorShape => kept<ConnectorShape>({
  id: r.id, definition: 'relation', location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, start: { shape: idOf(r.from) }, end: { shape: idOf(r.to) }, bends: [],
  label: r.label, startLabel: r.fromMult, endLabel: r.toMult, notes: r.notes, properties: { type: r.type },
});
/** The properties of a class shape that the class itself holds; any other it has (its corner radius) is the canvas's. */
export const CLASS_OWN = ['kind', 'stereo', 'fields', 'methods', UNPLACED];

export function toCanvas(doc: ClassDoc, id: string): ClassCanvas {
  const shapes: Shape[] = [...doc.classes.map(c => classShape(c, doc.pos[c.name])), ...doc.relations.map(r => relationShape(r))];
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
      if (s.definition === 'relation' && from && to) relations.push(kept({ id: s.id, from, to, type: p.type ?? 'assoc', label: s.label, fromMult: s.startLabel, toMult: s.endLabel, notes: s.notes }) as Relation);
    } else if (s.definition === 'class-box') {
      const name = nameOf.get(s.id)!;
      if (!p[UNPLACED]) pos[name] = { x: s.location.x, y: s.location.y };
      boxes.push(kept({ name, kind: p.kind ?? 'class', stereo: p.stereo, fields: p.fields ?? [], methods: p.methods ?? [], notes: s.notes }) as ClassBox);
    }
  }
  return { classes: boxes, relations, pos, ...(canvas.notes && { notes: canvas.notes }) };
}
