/**
 * Writing classes and relations back into a class canvas, keeping what the classes model knows nothing of: each
 * shape's style, size and frame, a relation's bends and where its ends sit, and every shape that is not a class or
 * a relation.
 */
import { isLine, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import { layoutCls, type ClassDoc } from '../../domain/cls';
import { toCanvas, toDoc, type ClassCanvas } from './convert';

const isClass = (s: Shape) => s.definition === 'class-box';
const isRelation = (s: Shape): s is ConnectorShape => s.definition === 'relation' && isLine(s);

/** Give every class that has no place one, beside the others (or lay them all out when none has). */
export function placed(doc: ClassDoc): ClassDoc {
  const missing = new Set(doc.classes.filter(c => !doc.pos[c.name]).map(c => c.name));
  if (!missing.size) return doc;
  return { ...doc, pos: missing.size === doc.classes.length ? layoutCls(doc) : { ...doc.pos, ...layoutCls(doc, missing) } };
}

/** The canvas with its classes and relations made to match `doc`, and everything else left as it was. */
export function withClasses<C extends ClassCanvas>(canvas: C, doc: ClassDoc, renamed: Record<string, string> = {}): C {
  const fresh = toCanvas(placed(doc), canvas.id).shapes;
  const oldByName = new Map(canvas.shapes.filter(isClass).map(s => [s.label!, s])), oldLines = new Map(canvas.shapes.filter(isRelation).map(s => [s.id, s]));
  const was = Object.fromEntries(Object.entries(renamed).map(([from, to]) => [to, from]));
  const taken = new Set(canvas.shapes.map(s => s.id)), idOf = new Map<string, string>();
  const boxes = fresh.filter(isClass).map(f => {
    const name = f.label!, old = oldByName.get(name) ?? oldByName.get(was[name]);
    let id = old?.id ?? name;
    if (!old) { for (let i = 2; taken.has(id); i++) id = name + i; taken.add(id); }
    idOf.set(name, id);
    // what the classes model holds comes from it; how the box looks and where it belongs stays the shape's own
    return old ? { ...old, label: name, location: f.location, properties: f.properties, ...(f.notes !== undefined ? { notes: f.notes } : {}) } as Shape : { ...f, id };
  });
  for (const b of boxes) if (b.notes !== undefined && !fresh.find(f => f.label === b.label)?.notes) delete (b as { notes?: string }).notes;
  const relations = fresh.filter(isRelation).flatMap((f): ConnectorShape[] => {
    const from = idOf.get(f.start!.shape), to = idOf.get(f.end!.shape); if (!from || !to) return [];
    const old = oldLines.get(f.id);
    // an end that still joins the same class keeps where on the class it sits
    const end = (which: 'start' | 'end', shape: string) => (old?.[which]?.shape === shape ? old[which]! : { shape });
    const line: ConnectorShape = { ...(old ?? f), start: end('start', from), end: end('end', to), properties: { ...old?.properties, type: f.properties!.type } };
    for (const key of ['label', 'startLabel', 'endLabel', 'notes'] as const) { if (f[key] !== undefined) line[key] = f[key]; else delete line[key]; }
    return [line];
  });
  const others = canvas.shapes.filter(s => !isClass(s) && !isRelation(s));
  // frames and text first (a frame comes before what is inside it), then the classes, then every line
  return { ...canvas, shapes: [...others.filter(s => !isLine(s)), ...boxes, ...relations, ...others.filter(isLine)] };
}


/** A canvas whose classes all have a place: one that came from a tool or from code has classes that don't yet. */
export function settled<C extends ClassCanvas>(canvas: C): C {
  return canvas.shapes.some(s => isClass(s) && s.properties?.unplaced) ? withClasses(canvas, toDoc(canvas)) : canvas;
}
export type { Canvas };
