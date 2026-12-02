/**
 * Projects and references.
 *
 * A project holds the saved version of every canvas. A shape can point at a shape on any of them (or on its own
 * canvas) and then shows that shape's label, logo and properties in place of its own. It is still drawn by its
 * OWN kind: a sequence participant stays a box with a lifeline while showing a Kafka topic's name.
 *
 * A reference to another canvas reads the last SAVED version of it, which autosave keeps current. A reference
 * within one canvas reads the canvas as it is being edited.
 *
 * The target may be gone: deleted, or in a diagram that was not shared along with this one. So every reference
 * keeps a copy of what it last saw, and shows that, marked as a missing link.
 */
import { shapeById, type Canvas, type Project, type Reference, type Seen, type Shape, type ShapeDefinition } from './model';
import type { Catalogue } from './properties';
import { Refused, type Edit } from './edits';

export const canvasById = (project: Project, id: string): Canvas | undefined => project.canvases.find(c => c.id === id);

/** Put a canvas into the project as its saved version, replacing the one with the same id or adding it. */
export function saveInto(project: Project, canvas: Canvas): Project {
  const there = project.canvases.some(c => c.id === canvas.id);
  return { ...project, canvases: there ? project.canvases.map(c => c.id === canvas.id ? canvas : c) : [...project.canvases, canvas] };
}

export const removeCanvas = (project: Project, canvasId: string): Project => ({ ...project, canvases: project.canvases.filter(c => c.id !== canvasId) });

/** The shape a reference points at, or nothing if it cannot be found. `open` is the canvas being edited. */
export function find(project: Project | undefined, reference: Reference, open?: Canvas): Shape | undefined {
  const canvas = open && open.id === reference.canvasId ? open : project && canvasById(project, reference.canvasId);
  return canvas && shapeById(canvas, reference.shapeId);
}

/** What a shape shows of a target right now. */
export const seen = (target: Shape, definition: ShapeDefinition | undefined): Seen => {
  const logo = target.logo ?? definition?.defaultLogo;
  return { definition: target.definition, ...(target.label !== undefined && { label: target.label }), ...(logo !== undefined && { logo }), ...(target.properties && { properties: target.properties }) };
};

export interface Shown {
  label?: string;
  logo?: string;
  /** Values as stored; read one with `propertyValue` and `kind` to get defaults. */
  properties: Record<string, unknown>;
  /** The kind whose schema the properties belong to: the target's, for a reference. Unknown kinds give nothing. */
  kind?: ShapeDefinition;
  /** True when this is a reference whose target could not be found, so what is shown is the last-seen copy. */
  linkMissing: boolean;
}

/** What to show for a shape: its own label, logo and properties, or its target's. */
export function shown(shape: Shape, canvas: Canvas, catalogue: Catalogue): Shown {
  const kindOf = (id: string) => catalogue.definitions[id];
  if (!shape.reference) {
    const kind = kindOf(shape.definition), logo = shape.logo ?? kind?.defaultLogo;
    return { ...(shape.label !== undefined && { label: shape.label }), ...(logo !== undefined && { logo }), properties: shape.properties ?? {}, ...(kind && { kind }), linkMissing: false };
  }
  const target = find(catalogue.project, shape.reference, canvas);
  const from = target ? seen(target, kindOf(target.definition)) : shape.reference.lastSeen;
  const kind = from && kindOf(from.definition);
  return { ...(from?.label !== undefined && { label: from.label }), ...(from?.logo !== undefined && { logo: from.logo }), properties: from?.properties ?? {}, ...(kind && { kind }), linkMissing: !target };
}

/** Every shape in the project that points at this one: what to warn about before deleting it. */
export function referencesTo(project: Project, canvasId: string, shapeId: string): { canvasId: string; shapeId: string }[] {
  return project.canvases.flatMap(c => c.shapes.filter(s => s.reference?.canvasId === canvasId && s.reference.shapeId === shapeId).map(s => ({ canvasId: c.id, shapeId: s.id })));
}

/**
 * The edit that points a shape at a target. It carries what the target looks like now, so the edit is complete
 * on its own and gives the same result wherever it is applied.
 */
export function pointAt(shapeId: string, canvasId: string, targetId: string, open: Canvas, catalogue: Catalogue): Edit {
  const target = find(catalogue.project, { canvasId, shapeId: targetId }, open);
  if (!target) throw new Refused(`there is no shape called "${targetId}" to point at`);
  return { command: 'setReference', shapeId, values: { reference: { canvasId, shapeId: targetId, lastSeen: seen(target, catalogue.definitions[target.definition]) } } };
}

/** The edit that makes a referencing shape stand on its own again, keeping what it last saw of its target. */
export function standAlone(shape: Shape, catalogue: Catalogue): Edit {
  return { command: 'unlink', shapeId: shape.id, values: catalogue.definitions[shape.definition]?.canHaveLogo ? { keepLogo: true } : {} };
}

/** The same canvas with every reference's last-seen copy brought up to date. Not an edit: nothing to undo. */
export function withFreshReferences(canvas: Canvas, catalogue: Catalogue): Canvas {
  let changed = false;
  const shapes = canvas.shapes.map(s => {
    if (!s.reference) return s;
    const target = find(catalogue.project, s.reference, canvas);
    if (!target) return s;                                          // gone: keep what was last seen
    const now = seen(target, catalogue.definitions[target.definition]);
    if (JSON.stringify(now) === JSON.stringify(s.reference.lastSeen)) return s;
    changed = true;
    return { ...s, reference: { ...s.reference, lastSeen: now } };
  });
  return changed ? { ...canvas, shapes } : canvas;
}

/** What is wrong with the references on a canvas, as sentences. A target that cannot be found is not wrong. */
export function brokenReferences(canvas: Canvas, catalogue: Catalogue): string[] {
  const broken: string[] = [];
  for (const s of canvas.shapes) {
    if (!s.reference) continue;
    if (s.reference.canvasId === canvas.id && s.reference.shapeId === s.id) { broken.push(`"${s.id}" cannot point at itself`); continue; }
    const target = find(catalogue.project, s.reference, canvas);
    if (target?.reference) broken.push(`"${s.id}" must point at an original, and "${target.id}" is itself a reference`);
  }
  return broken;
}
