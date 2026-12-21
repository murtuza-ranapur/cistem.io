/** Access to the open system diagram: the document, its capacity results and the selected items. */
import { compute, type Results } from '../../domain/engine';
import { nextId, type Container, type Doc, type Edge, type Link, type Node } from '../../domain/model';
import { produce } from 'immer';
import { editor, useEditor, type Selection } from '../../store/editor';
import { sysOf } from '../../kinds/system/merge';
import { callShape, componentShape, environmentShape, linkShape, type SystemCanvas } from '../../kinds/system/convert';
import { editsBetween } from '../../core/diff';
import { resize, type Edit } from '../../core/edits';
import type { Shape } from '../../core/model';
import { apply } from '../freeform/actions';

/**
 * What is stored for a system diagram is a canvas (src/kinds/system), and it is the only thing that is edited:
 * every change here is said to the core as edits on shapes. The load engine, the layout and (for now) the panel
 * and the drawing read the canvas as components and connections (`sysDoc`); nothing is written back through that.
 */
const canvasNow = () => editor().open.doc as SystemCanvas;
/** The open system diagram as it is: a canvas of shapes. */
export const canvas = canvasNow;
export const sysDoc = (): Doc => sysOf(canvasNow());
export const useSysDoc = (): Doc => sysOf(useEditor(s => s.open.doc) as SystemCanvas);
/** What a shape of the system is read as: a component, a connection, an environment, or a link between environments. */
type Found = { is: 'node'; part: Node } | { is: 'edge'; part: Edge } | { is: 'container'; part: Container } | { is: 'link'; part: Link };
function find(doc: Doc, id: string): Found | null {
  const node = doc.nodes.find(x => x.id === id); if (node) return { is: 'node', part: node };
  const edge = doc.edges.find(x => x.id === id); if (edge) return { is: 'edge', part: edge };
  const container = doc.containers.find(x => x.id === id); if (container) return { is: 'container', part: container };
  const link = doc.links.find(x => x.id === id); return link ? { is: 'link', part: link } : null;
}
const shapeOf = (doc: Doc, f: Found): Shape =>
  f.is === 'node' ? componentShape(f.part, doc.detail[f.part.id]) : f.is === 'edge' ? callShape(f.part)
  : f.is === 'container' ? environmentShape(f.part, doc.frames[f.part.id], f.part.parent ?? undefined) : linkShape(f.part);

/**
 * The edits that change one part of the system. `recipe` is handed the part as the system reads it (a component
 * with its type's fields, a connection, an environment, a link) and changes it; what it changed is said to the
 * core as edits on the part's shape. Only that: what the canvas alone knows about the shape (its group, a plain
 * frame it is in, how tall it is drawn, its other styles) is not touched.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function partEdits(id: string, recipe: (part: any) => void): Edit[] {
  const now = canvasNow(), doc = sysOf(now), was = find(doc, id), shape = now.shapes.find(s => s.id === id);
  if (!was || !shape) return [];
  const part = produce(was.part, recipe);
  if (part === was.part) return [];
  const edits = editsBetween(shapeOf(doc, was), shapeOf(doc, { ...was, part } as Found));
  // a component's shape is as wide as the component says and as tall as the canvas has it
  return edits.map(e => (e.command === 'resize' && was.is === 'node' ? resize(id, (e.values as { width: number }).width, shape.size.height) : e));
}
/** Change one part of the system: one undo step (or part of the transaction in progress). False when the core refuses it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const editPart = (id: string, recipe: (part: any) => void): boolean => apply(...partEdits(id, recipe));
/** Change several parts of the system as one step. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const editParts = (changes: Iterable<readonly [string, (part: any) => void]>): boolean => apply(...[...changes].flatMap(([id, recipe]) => partEdits(id, recipe)));

/**
 * Capacity results, computed once per document version — and not at all when only positions changed
 * (dragging): where things are drawn doesn't change the load model.
 */
const cache = new WeakMap<Doc, Results>();
let last: { doc: Doc; results: Results } | null = null;
export function resultsOf(doc: Doc): Results {
  let r = cache.get(doc);
  if (!r) {
    r = last && onlyMoved(last.doc, doc) ? last.results : compute(doc);
    cache.set(doc, r);
  }
  last = { doc, results: r };
  return r;
}
function onlyMoved(a: Doc, b: Doc): boolean {
  // the lists are made afresh each time the canvas is read; what is in them is the same object when it did not change
  const same = <T>(x: T[], y: T[]) => x === y || (x.length === y.length && x.every((v, i) => v === y[i]));
  if (!same(a.edges, b.edges) || !same(a.containers, b.containers) || !same(a.links, b.links) || a.nodes.length !== b.nodes.length) return false;
  return a.nodes.every((n, i) => {
    const m = b.nodes[i];
    if (n === m) return true;
    if (n.id !== m.id) return false;
    const keys = new Set([...Object.keys(n), ...Object.keys(m)]);
    for (const k of keys) if (k !== 'x' && k !== 'y' && (n as unknown as Record<string, unknown>)[k] !== (m as unknown as Record<string, unknown>)[k]) return false;
    return true;
  });
}
export const useResults = () => resultsOf(useSysDoc());

/** What a shape on a system canvas is to the system: a component, a connection or an environment. A plain shape (text, a frame) is none of them. */
export type Part = 'node' | 'edge' | 'container';
const parts = new WeakMap<Doc, Map<string, Part>>();
export function partOf(doc: Doc, id: string | null | undefined): Part | null {
  let m = parts.get(doc);
  if (!m) { m = new Map<string, Part>([...doc.nodes.map(n => [n.id, 'node'] as const), ...doc.edges.map(e => [e.id, 'edge'] as const), ...doc.containers.map(c => [c.id, 'container'] as const)]); parts.set(doc, m); }
  return (id && m.get(id)) || null;
}
/** The first selected shape (the one the panel shows), when it is part of the system. */
export function primaryPart(doc: Doc, s: Selection | null = editor().selection): { part: Part; id: string } | null {
  const id = s?.type === 'shape' ? s.ids[0] : undefined, part = partOf(doc, id);
  return id && part ? { part, id } : null;
}
/** The selected components (primary first). */
export function selectedNodeIds(): string[] {
  const s = editor().selection;
  if (s?.type !== 'shape') return [];
  const doc = sysDoc();
  return s.ids.filter(id => partOf(doc, id) === 'node');
}
const maps = new WeakMap<Doc, Map<string, Node>>();
/** Nodes by id (built once per document version). */
export function nodeMap(doc: Doc): Map<string, Node> {
  let m = maps.get(doc);
  if (!m) { m = new Map(doc.nodes.map(n => [n.id, n])); maps.set(doc, m); }
  return m;
}
export const findNode = (doc: Doc, id: string | null | undefined): Node | undefined => (id ? nodeMap(doc).get(id) : undefined);

/** A new id that nothing in the diagram uses yet (`candidate` when it's free). */
export function freshId(doc: Doc, prefix: 'n' | 'e' | 'c' | 'l', candidate?: string): string {
  const taken = new Set<string>([...doc.nodes, ...doc.edges, ...doc.containers, ...doc.links].map(x => x.id));
  if (candidate && !taken.has(candidate)) return candidate;
  let id: string;
  do id = nextId(prefix); while (taken.has(id));
  return id;
}
