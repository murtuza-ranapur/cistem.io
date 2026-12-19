/**
 * On-disk document format.
 *
 * The editor works on a flat `Doc` (nodes carry x/y). Files separate the
 * model (what the system is) from the layout (where things are drawn), and
 * carry a `kind` so other diagram kinds can share the same envelope later.
 *
 *   { version, kind, meta, model, layout }
 *
 * JSON Schema: schema/cistem.schema.json
 */
import { isLogo } from '../lib/logo';
import { adopt, isPaletteColor, customWidth, edgeCalls, qty, type Doc, type NodeData, type Node, type Edge, type Container, type Link, type Frame } from './model';
import { sanitizeSeq, type SeqDoc } from './seq';
import { layoutCls, sanitizeCls, type ClassDoc } from './cls';
import { toCanvas as classToCanvas } from '../kinds/class/convert';
import { settled } from '../kinds/class/merge';
import { toCanvas as sysToCanvas, toDoc as sysToDoc, type SystemCanvas } from '../kinds/system/convert';
import { toCanvas as seqToCanvas, type SequenceCanvas } from '../kinds/sequence/convert';
import { itemNotes, noteToFile, sanitizeNotes, type CanvasNote, type NoteFile } from './notes';
import { freeModel, readFreeModel, type FreeDoc } from './freeform';

export const FORMAT_VERSION = 4;
export type DiagramKind = 'system' | 'sequence' | 'class' | 'freeform';
export const KINDS_OF_DIAGRAM: DiagramKind[] = ['system', 'sequence', 'class', 'freeform'];

export interface DiagramFile {
  version: number;
  kind: DiagramKind;
  meta: { title: string; created: string; updated: string; tags?: string[] };
  model: {
    nodes: NodeData[];
    edges: Edge[];
    containers: Container[];
    links: Link[];
    notes?: NoteFile['model'];
  };
  layout: {
    positions: Record<string, { x: number; y: number }>;
    frames: Record<string, Frame>;
    detail?: Record<string, 'compact' | 'expanded'>;
    notes?: NoteFile['layout'];
  };
}

/** Canvas notes split into the model (content) and layout (geometry) parts of a file; nothing when there are none. */
function notesParts(notes: CanvasNote[] | undefined) {
  const f = noteToFile(notes);
  return f ? { model: { notes: f.model }, layout: { notes: f.layout } } : { model: {}, layout: {} };
}

/** A system diagram on disk: a canvas of the system kind, saved as the core model saves it. */
export interface SystemFile {
  version: number;
  kind: 'system';
  meta: DiagramFile['meta'];
  model: Record<string, unknown>;
  layout: { notes?: NoteFile['layout'] };
}
export function sysToFile(doc: SystemCanvas, meta?: Partial<DiagramFile['meta']>): SystemFile {
  const now = new Date().toISOString(), notes = notesParts(doc.notes);
  return {
    version: FORMAT_VERSION, kind: 'system',
    meta: { title: meta?.title ?? 'Untitled system', created: meta?.created ?? now, updated: now, ...(meta?.tags ? { tags: meta.tags } : {}) },
    model: { ...freeModel(doc), ...notes.model },
    layout: { ...notes.layout },
  };
}
/** Components and connections (from a tool, a generator or a file of before) as a system canvas. */
export const systemCanvas = (doc: Doc): SystemCanvas => sysToCanvas(doc, 'canvas-' + Math.random().toString(36).slice(2, 10));

/**
 * A system diagram as a file of before canvases: components and connections in the model, positions and frames
 * in the layout. Still what the load engine's fixtures and the server's tools are written in.
 */
export function toFile(doc: Doc, meta?: Partial<DiagramFile['meta']>): DiagramFile {
  const now = new Date().toISOString();
  const positions: DiagramFile['layout']['positions'] = {};
  const nodes = doc.nodes.map(n => { const { x, y, ...rest } = n; positions[n.id] = { x, y }; return rest; });
  const notes = notesParts(doc.notes);
  return {
    version: FORMAT_VERSION,
    kind: 'system',
    meta: { title: meta?.title ?? 'Untitled system', created: meta?.created ?? now, updated: now, ...(meta?.tags ? { tags: meta.tags } : {}) },
    model: { nodes, edges: doc.edges, containers: doc.containers ?? [], links: doc.links ?? [], ...notes.model },
    layout: { positions, frames: doc.frames ?? {}, ...(Object.keys(doc.detail ?? {}).length ? { detail: doc.detail } : {}), ...notes.layout },
  };
}

/** A sequence diagram on disk: a canvas of the sequence kind, saved as the core model saves it. */
export interface SequenceFile {
  version: number;
  kind: 'sequence';
  meta: DiagramFile['meta'];
  model: Record<string, unknown>;
  layout: { notes?: NoteFile['layout'] };
}
export function seqToFile(doc: SequenceCanvas, meta?: Partial<DiagramFile['meta']>): SequenceFile {
  const now = new Date().toISOString(), notes = notesParts(doc.notes);
  return {
    version: FORMAT_VERSION, kind: 'sequence',
    meta: { title: meta?.title ?? 'Untitled sequence', created: meta?.created ?? now, updated: now, ...(meta?.tags ? { tags: meta.tags } : {}) },
    model: { ...freeModel(doc), ...notes.model },
    layout: { ...notes.layout },
  };
}
/** Participants and rows (from text, a system diagram's path or a file of before) as a sequence canvas. */
export const sequenceCanvas = (seq: SeqDoc): SequenceCanvas => seqToCanvas(seq, 'canvas-' + Math.random().toString(36).slice(2, 10));
/** A class diagram on disk: a canvas of the class kind, saved as the core model saves it. */
export interface ClassFile {
  version: number;
  kind: 'class';
  meta: DiagramFile['meta'];
  model: Record<string, unknown>;
  layout: { notes?: NoteFile['layout'] };
}
export function clsToFile(doc: FreeDoc, meta?: Partial<DiagramFile['meta']>): ClassFile {
  const now = new Date().toISOString(), notes = notesParts(doc.notes);
  return {
    version: FORMAT_VERSION, kind: 'class',
    meta: { title: meta?.title ?? 'Untitled classes', created: meta?.created ?? now, updated: now, ...(meta?.tags ? { tags: meta.tags } : {}) },
    model: { ...freeModel(doc), ...notes.model },
    layout: { ...notes.layout },
  };
}
/** Classes and relations (from code, tables or a file of before) as a class canvas, every class given a place. */
export function classCanvas(classes: ClassDoc): FreeDoc {
  const missing = new Set(classes.classes.filter(c => !classes.pos[c.name]).map(c => c.name));
  const pos = !missing.size ? classes.pos : missing.size === classes.classes.length ? layoutCls(classes) : { ...classes.pos, ...layoutCls(classes, missing) };
  return classToCanvas({ ...classes, pos }, 'canvas-' + Math.random().toString(36).slice(2, 10));
}
/** A free-form diagram on disk. `model` is the canvas as the core model saves it; it carries its own format version. */
export interface FreeformFile {
  version: number;
  kind: 'freeform';
  meta: DiagramFile['meta'];
  model: Record<string, unknown>;
  layout: { notes?: NoteFile['layout'] };
}
export function freeToFile(doc: FreeDoc, meta?: Partial<DiagramFile['meta']>): FreeformFile {
  const now = new Date().toISOString(), notes = notesParts(doc.notes);
  return {
    version: FORMAT_VERSION, kind: 'freeform',
    meta: { title: meta?.title ?? 'Untitled free-form', created: meta?.created ?? now, updated: now, ...(meta?.tags ? { tags: meta.tags } : {}) },
    model: { ...freeModel(doc), ...notes.model },
    layout: { ...notes.layout },
  };
}
export type Loaded =
  | { kind: 'freeform'; free: FreeDoc; meta: DiagramFile['meta'] }
  | { kind: 'class'; cls: FreeDoc; meta: DiagramFile['meta'] }
  | { kind: 'system'; doc: SystemCanvas; meta: DiagramFile['meta'] }
  | { kind: 'sequence'; seq: SequenceCanvas; meta: DiagramFile['meta'] };
/** Read a file of any kind and version. */
export function readAny(input: unknown): Loaded {
  const d: any = input;
  if (d && typeof d === 'object' && d.kind === 'freeform') {
    if (typeof d.version === 'number' && d.version > FORMAT_VERSION) throw new Error(`Document version ${d.version} is newer than this app understands (${FORMAT_VERSION})`);
    return { kind: 'freeform', free: withNotes(readFreeModel(d.model), d), meta: cleanMeta(d.meta, 'Untitled free-form') };
  }
  if (d && typeof d === 'object' && d.kind === 'class') {
    if (typeof d.version === 'number' && d.version > FORMAT_VERSION) throw new Error(`Document version ${d.version} is newer than this app understands (${FORMAT_VERSION})`);
    const m = d.model ?? {}, meta = cleanMeta(d.meta, 'Untitled classes');
    // a canvas, as class diagrams are saved now
    if (Array.isArray(m.shapes)) return { kind: 'class', cls: withNotes(settled(readFreeModel(m)), d), meta };
    // classes and relations with positions beside them, as they were saved before: made a canvas as it is opened
    if (!Array.isArray(m.classes) || !Array.isArray(m.relations)) throw new Error('Malformed class diagram');
    return { kind: 'class', cls: withNotes(classCanvas(sanitizeCls(m, d.layout?.positions)), d), meta };
  }
  if (d && typeof d === 'object' && d.kind === 'sequence') {
    if (typeof d.version === 'number' && d.version > FORMAT_VERSION) throw new Error(`Document version ${d.version} is newer than this app understands (${FORMAT_VERSION})`);
    const m = d.model ?? {};
    const meta = cleanMeta(d.meta, 'Untitled sequence');
    // a canvas, as sequences are saved now
    if (Array.isArray(m.shapes)) return { kind: 'sequence', seq: withNotes(readFreeModel(m) as SequenceCanvas, d), meta };
    // participants and rows, as they were saved before: made a canvas as it is opened
    if (!Array.isArray(m.participants) || !Array.isArray(m.rows)) throw new Error('Malformed sequence');
    return { kind: 'sequence', seq: withNotes(sequenceCanvas(sanitizeSeq(m)), d), meta };
  }
  // a canvas, as system diagrams are saved now
  if (d && typeof d === 'object' && d.model && Array.isArray(d.model.shapes)) {
    if (typeof d.version === 'number' && d.version > FORMAT_VERSION) throw new Error(`Document version ${d.version} is newer than this app understands (${FORMAT_VERSION})`);
    return { kind: 'system', doc: withNotes(readFreeModel(d.model) as SystemCanvas, d), meta: cleanMeta(d.meta, 'Untitled system') };
  }
  // components and connections with positions beside them, as they were saved before: made a canvas as it is opened
  const before = fromFile(input);
  return { kind: 'system', doc: systemCanvas(before.doc), meta: before.meta };
}
/** Add a file's canvas notes (when it has any) to a document read from it. */
function withNotes<D extends { notes?: CanvasNote[] }>(doc: D, file: any): D {
  const notes = sanitizeNotes(file?.model?.notes, file?.layout?.notes);
  return notes.length ? { ...doc, notes } : doc;
}
/** meta from an untrusted file: a string title, ISO-ish timestamps, string tags. */
export function cleanMeta(raw: unknown, fallback: string): DiagramFile['meta'] {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
  return {
    title: s(m.title).trim() || fallback,
    // stable fallbacks: reading the same file twice must give the same meta (autosave compares them)
    created: s(m.created) || s(m.updated) || '', updated: s(m.updated) || s(m.created) || '',
    ...(Array.isArray(m.tags) ? { tags: m.tags.filter(t => typeof t === 'string') } : {}),
  };
}
export function kindOfFile(input: unknown): DiagramKind { const k = (input as any)?.kind; return k === 'sequence' || k === 'class' || k === 'freeform' ? k : 'system'; }

/** Accepts any version this app has ever written and returns an editor Doc. */
export function fromFile(input: unknown): { doc: Doc; meta: DiagramFile['meta'] } {
  // a canvas: read as the system it holds
  const given = input as { model?: { shapes?: unknown }; meta?: unknown } | null;
  if (given && typeof given === 'object' && Array.isArray(given.model?.shapes)) {
    const read = readAny(input);
    if (read.kind === 'system') return { doc: sysToDoc(read.doc), meta: read.meta };
  }
  const f = migrate(input);
  const c = cleanSystem(f);
  const doc = withNotes(adopt({ nodes: c.nodes, edges: c.edges, containers: c.containers, links: c.links, frames: c.frames, detail: f.layout.detail ?? {} }), f);
  return { doc, meta: cleanMeta(f.meta, 'Untitled system') };
}

/** Keep an edge's label and style only when they are values the editor writes. */
function edgeStyle(e: any) {
  // a connection lists the endpoints it calls, each with its calls per request (files before this had one `endpoint`)
  if (typeof e.endpoint === 'number' && !Array.isArray(e.endpoints)) e.endpoints = [{ i: e.endpoint, calls: qty(e.calls) || 1 }];
  delete e.endpoint;
  if ('endpoints' in e) {
    const seen = new Set<number>();
    const eps = Array.isArray(e.endpoints) ? e.endpoints.filter((x: any) => x && Number.isInteger(x.i) && x.i >= 0 && !seen.has(x.i) && seen.add(x.i)).map((x: any) => ({ i: x.i, calls: qty(x.calls) })) : [];
    if (eps.length) { e.endpoints = eps; e.calls = edgeCalls(e); } else delete e.endpoints;
  }
  if ('label' in e && (typeof e.label !== 'string' || !e.label.trim())) delete e.label;
  else if (typeof e.label === 'string') e.label = e.label.slice(0, 500);
  if ('showNotes' in e && e.showNotes !== true) delete e.showNotes;
  if ('line' in e && !['solid', 'dashed', 'dotted'].includes(e.line)) delete e.line;
  if ('color' in e && !isPaletteColor(e.color)) delete e.color;
  if ('width' in e && e.width !== 'thin' && e.width !== 'thick') delete e.width;
  if ('arrows' in e && e.arrows !== 'both' && e.arrows !== 'none') delete e.arrows;
  return e;
}

/**
 * A system model from an untrusted file, made safe to draw and edit: objects where objects belong, plain
 * unique ids, kinds that are identifiers, string names, numeric positions, arrays where arrays belong, and
 * edges/links between things that exist. Unknown fields are kept.
 */
function cleanSystem(f: DiagramFile) {
  const obj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
  const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
  const id = (v: unknown) => str(v).replace(/[^\w.:-]/g, '');
  const numOr = (v: unknown, d: number) => { const x = Number(v); return v !== null && v !== '' && Number.isFinite(x) ? x : d; };
  const unique = (seen: Set<string>, v: unknown, prefix: string) => { let i = id(v); if (!i || seen.has(i)) { let k = seen.size + 1; do i = `${prefix}${k++}`; while (seen.has(i)); } seen.add(i); return i; };
  const pos = obj(f.layout?.positions) ? f.layout.positions : {};
  const nodeIds = new Set<string>(), renamed = new Map<string, string>();
  const nodes = (Array.isArray(f.model?.nodes) ? f.model.nodes : []).filter(obj).map((n: any) => {
    const nid = unique(nodeIds, n.id, 'n'); if (str(n.id) && str(n.id) !== nid && !renamed.has(str(n.id))) renamed.set(str(n.id), nid);
    const p: Record<string, unknown> = obj(pos[str(n.id)]) ? pos[str(n.id)] : {};
    const { notes: _n, ...nRest } = n;
    const out: any = { ...nRest, id: nid, kind: /^[\w-]+$/.test(str(n.kind)) ? str(n.kind) : 'service', name: str(n.name), x: numOr(p.x, 0), y: numOr(p.y, 0), ...itemNotes(n.notes) };
    if ('tables' in n) out.tables = (Array.isArray(n.tables) ? n.tables : []).filter(obj).map((t: any) => ({ ...t, name: str(t.name), columns: (Array.isArray(t.columns) ? t.columns : []).filter(obj).map((c: any) => ({ ...c, name: str(c.name), type: str(c.type) })) }));
    if ('endpoints' in n) out.endpoints = (Array.isArray(n.endpoints) ? n.endpoints : []).filter(obj).map((e: any) => ({ ...e, method: str(e.method) || 'GET', path: str(e.path) }));
    if ('container' in n) out.container = n.container === null ? null : id(n.container) || null;
    if ('logo' in n && !isLogo(n.logo)) delete out.logo;
    if ('border' in n && n.border !== 'dashed') delete out.border;
    if ('color' in n && !isPaletteColor(n.color)) delete out.color;
    if ('width' in n) { const w = customWidth(n); if (w) out.width = w; else delete out.width; }
    return out;
  }) as Node[];
  const edgeIds = new Set<string>();
  const edges = (Array.isArray(f.model?.edges) ? f.model.edges : []).filter(obj)
    .map((e: any) => ({ ...e, from: renamed.get(str(e.from)) ?? id(e.from), to: renamed.get(str(e.to)) ?? id(e.to) }))
    .filter((e: any) => nodeIds.has(e.from) && nodeIds.has(e.to))
    .map(({ notes, ...e }: any) => edgeStyle({ ...e, id: unique(edgeIds, e.id, 'e'), ...itemNotes(notes) }));
  const cIds = new Set<string>();
  const containers = (Array.isArray(f.model?.containers) ? f.model.containers : []).filter(obj).map(({ notes, ...c }: any) => ({ ...c, ...itemNotes(notes), id: unique(cIds, c.id, 'c'), name: str(c.name), kind: /^[\w-]+$/.test(str(c.kind)) ? str(c.kind) : 'cloud', parent: c.parent ? id(c.parent) : null }));
  const lIds = new Set<string>();
  const links = (Array.isArray(f.model?.links) ? f.model.links : []).filter(obj).map((l: any) => ({ ...l, id: unique(lIds, l.id, 'l'), from: id(l.from), to: id(l.to), type: str(l.type) })).filter((l: any) => cIds.has(l.from) && cIds.has(l.to));
  const frames: Record<string, any> = {};
  if (obj(f.layout?.frames)) for (const [k, v] of Object.entries(f.layout.frames)) if (obj(v) && cIds.has(k)) frames[k] = { ...v, x: numOr(v.x, 0), y: numOr(v.y, 0), w: numOr(v.w, 300), h: numOr(v.h, 200) };
  return { nodes, edges, containers, links, frames };
}

type Migration = (d: any) => any;
const migrations: Record<number, Migration> = {
  // v1 → v2: the bare editor doc {targetRps, nodes[x,y], edges} becomes an envelope.
  1: (d) => {
    const now = new Date().toISOString();
    const positions: Record<string, { x: number; y: number }> = {};
    const nodes = (d.nodes ?? []).map((n: any) => { const { x = 0, y = 0, ...rest } = n; positions[n.id] = { x, y }; return rest; });
    return { version: 2, kind: 'system', meta: { title: 'Untitled system', created: now, updated: now }, model: { targetRps: d.targetRps ?? 1000, nodes, edges: d.edges ?? [] }, layout: { positions } };
  },
  // v2 → v3: containers (environments) and links between them. Nothing is placed in a container.
  2: (d) => ({ ...d, version: 3, model: { ...d.model, containers: [], links: [] }, layout: { ...d.layout, frames: {} } }),
  3: v3to4,
};

/**
 * v3 → v4:
 *  - load moves from one diagram-wide `targetRps` onto each Clients node (`rps`). Every client used to receive
 *    the full target, so each gets that number — results are unchanged.
 *  - a Kafka node is one topic. A node with topics [a, b, c] becomes the topic `a` (keeping its id, so edges and
 *    positions stay), plus new nodes for b and c below it, wired to the same neighbours. The old node name is
 *    kept as `cluster`.
 */
export function v3to4(d: any): any {
  const model = d.model ?? {}, layout = d.layout ?? {};
  const target = typeof model.targetRps === 'number' ? model.targetRps : 1000;
  const positions = { ...(layout.positions ?? {}) };
  const ids = new Set<string>((model.nodes ?? []).map((n: any) => n.id));
  let seq = 1; const freshId = (base: string) => { let id; do id = `${base}t${seq++}`; while (ids.has(id)); ids.add(id); return id; };
  const nodes: any[] = [], edges: any[] = [...(model.edges ?? [])];
  for (const n of model.nodes ?? []) {
    if (n.kind === 'entry') { nodes.push({ ...n, rps: typeof n.rps === 'number' ? n.rps : target }); continue; }
    if (n.kind !== 'queue' || !Array.isArray(n.topics)) { nodes.push(n); continue; }
    const { topics, ...rest } = n;
    const asTopic = (t: any) => ({ name: t?.name || n.name, partitions: t?.partitions ?? 6, schema: t?.schema ?? '', ...(t?.key ? { key: t.key } : {}), ...(t?.name && n.name && t.name !== n.name ? { cluster: n.name } : {}) });
    nodes.push({ ...rest, ...asTopic(topics[0]) });
    const p = positions[n.id] ?? { x: 0, y: 0 };
    topics.slice(1).forEach((t: any, i: number) => {
      const id = freshId(n.id);
      nodes.push({ ...rest, id, ...asTopic(t) });
      positions[id] = { x: p.x, y: p.y + (i + 1) * 132 };
      for (const e of model.edges ?? []) {
        if (e.from === n.id) edges.push({ ...e, id: freshId(e.id), from: id });
        else if (e.to === n.id) edges.push({ ...e, id: freshId(e.id), to: id });
      }
    });
  }
  const { targetRps: _drop, ...restModel } = model;
  return { ...d, version: 4, model: { ...restModel, nodes, edges }, layout: { ...layout, positions } };
}

export function detectVersion(d: any): number {
  if (d && typeof d === 'object' && typeof d.version === 'number') return d.version;
  if (d && Array.isArray(d.nodes) && Array.isArray(d.edges)) return 1;
  throw new Error('Not a cistem.dev document');
}

export function migrate(input: unknown): DiagramFile {
  let d: any = input, v = detectVersion(d);
  if (v > FORMAT_VERSION) throw new Error(`Document version ${v} is newer than this app understands (${FORMAT_VERSION})`);
  while (v < FORMAT_VERSION) { const m = migrations[v]; if (!m) throw new Error(`No migration from version ${v}`); d = m(d); v = d.version; }
  if (d.kind !== 'system') throw new Error(`Unsupported diagram kind "${d.kind}"`);
  if (!d.model || !Array.isArray(d.model.nodes) || !Array.isArray(d.model.edges)) throw new Error('Malformed model');
  d.layout = d.layout ?? { positions: {} };
  d.layout.positions = d.layout.positions ?? {};
  d.layout.frames = d.layout.frames ?? {};
  d.model.containers = d.model.containers ?? []; d.model.links = d.model.links ?? [];
  return d as DiagramFile;
}

/** Nodes with no stored position get laid out by the caller; this reports which. */
export function unpositioned(f: DiagramFile): string[] {
  return f.model.nodes.filter(n => !f.layout.positions[n.id]).map(n => n.id);
}
