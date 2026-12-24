/**
 * A system diagram as it is held today (src/domain/model.ts) to a system canvas of the core model, and back.
 * Until the system screen draws from the canvas, this is how the two are kept the same; afterwards it is how an
 * old file is opened.
 *
 * Nothing is dropped either way. What a component is called and where it is become the shape's label and
 * location; its colour and border become style; everything else it holds becomes a property.
 */
import { FORMAT_VERSION, isLine, type Canvas, type ConnectorShape, type Shape } from '../../core/model';
import type { CanvasNote } from '../../domain/notes';
import type { Container, Detail, Doc, Edge, Frame, Link, Node } from '../../domain/model';
import { adapterFor } from '../../core/kind';
import { system } from './index';

export type SystemCanvas = Canvas & { notes?: CanvasNote[] };

/** Without the keys that hold nothing, so a round trip gives back the same record. */
const kept = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;
const styled = <S extends Shape>(s: S): S => { if (s.style && !Object.keys(s.style).length) delete s.style; if (s.properties && !Object.keys(s.properties).length) delete s.properties; return s; };
const lineOf = (id: string, definition: string, from: string, to: string, more: Partial<ConnectorShape>): ConnectorShape =>
  styled(kept({ id, definition, location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, start: { shape: from }, end: { shape: to }, bends: [], ...more }));

/** What of a node is the shape itself; the rest are its properties. */
const OF_THE_SHAPE = new Set(['id', 'kind', 'name', 'container', 'notes', 'logo', 'border', 'color', 'width', 'x', 'y']);

/** An environment as a shape: its frame is where the shape is, and how big. */
export const environmentShape = (c: Container, frame: Frame | undefined, around: string | undefined): Shape => {
  const f = frame ?? { x: 0, y: 0, w: 0, h: 0 };
  return styled(kept({
    id: c.id, definition: 'environment', location: { x: f.x, y: f.y }, size: { width: f.w, height: f.h }, label: c.name, parent: around, notes: c.notes,
    properties: kept({ kind: c.kind, provider: c.provider, owner: c.owner, note: c.note }),
    style: kept({ fillColor: c.color, fillMode: c.fill, lineDash: c.border }),
  }));
};
/** A component as a shape: its type is the shape's definition, and what the type holds are its properties. */
export const componentShape = (n: Node, detail?: Detail): Shape => {
  const properties: Record<string, unknown> = Object.fromEntries(Object.entries(n).filter(([k, v]) => !OF_THE_SHAPE.has(k) && v !== undefined));
  if (detail) properties.detail = detail;
  return styled(kept({
    id: n.id, definition: n.kind, location: { x: n.x, y: n.y }, size: { width: n.width ?? 0, height: 0 }, label: n.name, parent: n.container ?? undefined, notes: n.notes, logo: n.logo,
    properties, style: kept({ fillColor: n.color, lineDash: n.border }),
  }));
};
/** A connection as a line between two components. */
export const callShape = (e: Edge): ConnectorShape => lineOf(e.id, 'call', e.from, e.to, {
  label: e.label, notes: e.notes, properties: kept({ calls: e.calls, endpoints: e.endpoints, showNotes: e.showNotes }),
  style: kept({ lineDash: e.line, lineColor: e.color, lineWidth: e.width, startMarker: e.arrows === 'both' ? 'arrow' : undefined, endMarker: e.arrows === 'none' ? 'none' : undefined }),
});
/** A link as a line between two environments. */
export const linkShape = (l: Link): ConnectorShape => lineOf(l.id, 'link', l.from, l.to, { properties: kept({ type: l.type, latencyMs: l.latencyMs }) });

export function toCanvas(doc: Doc, id: string): SystemCanvas {
  const shapes: Shape[] = [];
  // an environment is listed before what is inside it: the list is the drawing order
  const listed = new Set<string>();
  const list = (c: Container) => {
    if (listed.has(c.id)) return;
    listed.add(c.id);
    const around = c.parent ? doc.containers.find(x => x.id === c.parent) : undefined;
    if (around) list(around);
    shapes.push(environmentShape(c, doc.frames[c.id], around?.id));
  };
  doc.containers.forEach(list);
  for (const n of doc.nodes) shapes.push(componentShape(n, doc.detail[n.id]));
  for (const e of doc.edges) shapes.push(callShape(e));
  for (const l of doc.links) shapes.push(linkShape(l));
  return { id, formatVersion: FORMAT_VERSION, kind: system.id, shapes, ...(doc.notes && { notes: doc.notes }) };
}

/** What one shape was read as, kept while the shape is the same object and is inside the same environment: so a part that did not change is the very same object in the system read from the next version of the canvas. */
const read = new WeakMap<Shape, { inside: string | undefined; made: unknown }>();
const once = <T>(s: Shape, inside: string | undefined, make: () => T): T => {
  const known = read.get(s);
  if (known && known.inside === inside) return known.made as T;
  const made = make();
  read.set(s, { inside, made });
  return made;
};

/**
 * One component, read from its shape: what its card shows and what the load engine reads. `around`: the
 * environment it is in. A shape with no label is a component with an empty name: a name is always text.
 */
export function componentOf(s: Shape, around?: string): Node {
  const style = s.style ?? {}, { detail: _detail, ...rest } = s.properties ?? {};
  return kept({ id: s.id, kind: s.definition, x: s.location.x, y: s.location.y, name: s.label ?? '', container: around, notes: s.notes, logo: s.logo, border: style.lineDash, color: style.fillColor, width: s.size.width || undefined, ...rest }) as unknown as Node;
}

/** One environment, read from its shape: what its frame says. `around`: the environment it is in. */
export function containerOf(s: Shape, around?: string): Container {
  const p = s.properties ?? {}, style = s.style ?? {};
  return { ...kept({ id: s.id, kind: p.kind, name: s.label ?? '', provider: p.provider, owner: p.owner, note: p.note, notes: s.notes, color: style.fillColor, fill: style.fillMode, border: style.lineDash }), parent: around ?? null } as Container;
}

/** One connection, read from its line. A call drawn on the canvas has no number until one is set: once per request, as its definition says. */
export function callOf(s: ConnectorShape): Edge {
  const p = s.properties ?? {}, style = s.style ?? {};
  return kept({
    id: s.id, from: s.start?.shape, to: s.end?.shape, calls: p.calls ?? 1, notes: s.notes, endpoints: p.endpoints, label: s.label, showNotes: p.showNotes,
    line: style.lineDash, color: style.lineColor, width: style.lineWidth, arrows: style.startMarker === 'arrow' ? 'both' : style.endMarker === 'none' ? 'none' : undefined,
  }) as unknown as Edge;
}

export function toDoc(canvas: SystemCanvas): Doc {
  const what = (s: Shape) => adapterFor(system, s.definition)?.behaviour, is = (s: Shape, w: string) => { const b = what(s); return !!b && w in b; };
  const frames: Record<string, Frame> = {}, detail: Record<string, Detail> = {};
  const containers: Container[] = [], nodes: Node[] = [], edges: Edge[] = [], links: Link[] = [];
  // the environment a shape is in: the nearest thing round it that is one (a plain frame round it is not)
  const byId = new Map(canvas.shapes.map(s => [s.id, s]));
  const environmentOf = (s: Shape): string | undefined => {
    for (let up = s.parent ? byId.get(s.parent) : undefined, n = 0; up && n < 64; up = up.parent ? byId.get(up.parent) : undefined, n++) if (is(up, 'bounds')) return up.id;
    return undefined;
  };
  for (const s of canvas.shapes) {
    const p = s.properties ?? {};
    if (isLine(s)) {
      if (!s.start || !s.end) continue;
      if (is(s, 'calls')) edges.push(once(s, undefined, () => callOf(s)));
      else if (is(s, 'joins')) links.push(once(s, undefined, () => ({ id: s.id, from: s.start!.shape, to: s.end!.shape, type: p.type, latencyMs: p.latencyMs } as Link)));
    } else if (is(s, 'bounds')) {
      // an environment that has not been laid out yet has no size here, and no frame there
      if (s.size.width || s.size.height) frames[s.id] = { x: s.location.x, y: s.location.y, w: s.size.width, h: s.size.height };
      const around = environmentOf(s);
      containers.push(once(s, around, () => containerOf(s, around)));
    } else if (is(s, 'carries')) {
      if (p.detail) detail[s.id] = p.detail as Detail;
      const around = environmentOf(s);
      nodes.push(once(s, around, () => componentOf(s, around)));
    }
  }
  return { nodes, edges, containers, links, frames, detail, ...(canvas.notes && { notes: canvas.notes }) };
}
