/**
 * The open class canvas, read and edited.
 *
 * The canvas of shapes is what is stored and what is edited: every change the class tools make is said to the
 * core as edits (src/core/edits.ts), checked by its rules and one step to undo. Classes and relations
 * (`classDoc`) are a way of reading the canvas, for the text, the importers and the panel; nothing is written
 * back from them.
 */
import { oncePerObject } from '../../lib/remember';
import { produce } from 'immer';
import { editsBetween, editsToMake } from '../../core/diff';
import { Refused, type Edit } from '../../core/edits';
import { isLine, type ConnectorShape, type Shape } from '../../core/model';
import type { ClassBox, ClassDoc, Relation } from '../../domain/cls';
import type { FreeDoc } from '../../domain/freeform';
import { CLASS_OWN, classShape, relationShape, toDoc } from '../../kinds/class/convert';
import { withClasses } from '../../kinds/class/merge';
import { type Selection } from '../../store/editor';
import { hint } from '../../store/ui';
import { apply } from '../freeform/actions';
import { docOf, useDoc } from '../shared';

const readOnce = oncePerObject((canvas: FreeDoc) => toDoc(canvas));
/** The classes and relations of a canvas. The same canvas gives the same object, so React can tell nothing changed. */
export function classesOf(canvas: FreeDoc): ClassDoc {
  return readOnce(canvas);
}
export const classDoc = (): ClassDoc => classesOf(docOf('class'));
export const useClassDoc = (): ClassDoc => classesOf(useDoc('class'));

const isClass = (s: Shape) => s.definition === 'class-box';
const isRelation = (s: Shape): s is ConnectorShape => s.definition === 'relation' && isLine(s);
/** The shape of the class called `name`, and the name of the class a shape is. */
export const shapeOfClass = (name: string): string | undefined => docOf('class').shapes.find(s => isClass(s) && s.label === name)?.id;
export const classOfShape = (id: string): string | undefined => { const s = docOf('class').shapes.find(s => s.id === id); return s && isClass(s) ? s.label : undefined; };
/** What is selected, in the classes' terms: the names of the selected classes, or the id of a selected relation. */
export function picked(sel: Selection | null): { classes: string[]; relation?: string } {
  if (sel?.type !== 'shape') return { classes: [] };
  const shapes = docOf('class').shapes.filter(s => sel.ids.includes(s.id));
  return { classes: shapes.filter(isClass).map(s => s.label!), relation: shapes.find(isRelation)?.id };
}

const own = new Set(CLASS_OWN);
/** A class's shape as it is, with what the class holds made to be `c`. Its look, size and other properties stay. */
function asShape(shape: Shape, c: ClassBox): Shape {
  const made = classShape(c, shape.properties?.unplaced ? undefined : shape.location, shape.id);
  const others = Object.fromEntries(Object.entries(shape.properties ?? {}).filter(([k]) => !own.has(k)));
  const { notes: _notes, ...rest } = shape;
  return { ...rest, label: made.label, ...(made.notes !== undefined && { notes: made.notes }), properties: { ...others, ...made.properties } };
}
/** A relation's line as it is, with what the relation holds made to be `r`. An end still on the same class keeps where it sits. */
function asLine(line: ConnectorShape, r: Relation): ConnectorShape {
  const made = relationShape(r, n => shapeOfClass(n) ?? n);
  const end = (which: 'start' | 'end') => (line[which]?.shape === made[which]!.shape ? line[which]! : made[which]!);
  const out: ConnectorShape = { ...line, start: end('start'), end: end('end'), properties: { ...line.properties, type: r.type } };
  for (const key of ['label', 'startLabel', 'endLabel', 'notes'] as const) { if (made[key] !== undefined) out[key] = made[key]; else delete out[key]; }
  return out;
}

/**
 * The edits that change one class (by its name) or one relation (by its id). `recipe` changes it as it is read;
 * what differs between its shape before and after is said. Where it is, its look and its group are not touched.
 */
export function partEdits(key: string, recipe: ((c: ClassBox) => void) | ((r: Relation) => void)): Edit[] {
  const canvas = docOf('class'), doc = classesOf(canvas);
  const c = doc.classes.find(x => x.name === key), id = c ? shapeOfClass(key) : key, shape = id && canvas.shapes.find(s => s.id === id);
  if (!shape) return [];
  if (c) { const next = produce(c, recipe as (c: ClassBox) => void); return next === c ? [] : editsBetween(shape, asShape(shape, next)); }
  const r = doc.relations.find(x => x.id === key);
  if (!r || !isRelation(shape)) return [];
  const next = produce(r, recipe as (r: Relation) => void);
  return next === r ? [] : editsBetween(shape, asLine(shape, next));
}
/** Change one class or relation: one undo step (or part of the transaction in progress). False when the core refuses it. */
export const editPart = (key: string, recipe: ((c: ClassBox) => void) | ((r: Relation) => void)): boolean => apply(...partEdits(key, recipe));
/** Change several as one step. */
export const editParts = (changes: Iterable<readonly [string, (c: ClassBox) => void]>): boolean => apply(...[...changes].flatMap(([key, recipe]) => partEdits(key, recipe)));

/**
 * Make the classes and relations what `next` says: classes read in from code, or the text retyped. What they
 * should be is worked out as before (`withClasses`: a class keeps its shape, its look and its place); saying it is
 * the edits between the shapes as they are and as they should be, so what did not change is not touched.
 * `renamed`: classes whose name changed, old name to new, so they stay the same box.
 */
export function makeClasses(next: ClassDoc, renamed: Record<string, string> = {}): boolean {
  const canvas = docOf('class'), ours = (s: Shape) => isClass(s) || isRelation(s);
  const target = withClasses(canvas, next, renamed).shapes.filter(ours);
  let edits: Edit[];
  try { edits = editsToMake(canvas, canvas.shapes.filter(ours), target); }
  catch (e) { if (!(e instanceof Refused)) throw e; hint(e.message.charAt(0).toUpperCase() + e.message.slice(1), 2600); return false; }
  return apply(...edits);
}
