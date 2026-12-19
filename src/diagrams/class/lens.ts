/**
 * A class canvas read as classes and relations (the model the text format, the importers and the panel speak), and
 * written back. The canvas is what is stored and drawn; this is a view of it for code that thinks in classes.
 * Writing back (src/kinds/class/merge.ts) keeps everything on the canvas the classes model knows nothing of.
 */
import { produce } from 'immer';
import { isLine, type ConnectorShape, type Shape } from '../../core/model';
import { brokenRules } from '../../core/rules';
import type { ClassDoc } from '../../domain/cls';
import type { FreeDoc } from '../../domain/freeform';
import { catalogueFor } from '../../kinds';
import { toDoc } from '../../kinds/class/convert';
import { withClasses } from '../../kinds/class/merge';
import { change, type Selection } from '../../store/editor';
import { hint } from '../../store/ui';
import { docOf, useDoc } from '../shared';

const views = new WeakMap<FreeDoc, ClassDoc>();
/** The classes and relations of a canvas. The same canvas gives the same object, so React can tell nothing changed. */
export function classesOf(canvas: FreeDoc): ClassDoc {
  let doc = views.get(canvas);
  if (!doc) views.set(canvas, doc = toDoc(canvas));
  return doc;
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

/** Change the open canvas through its classes and relations. One undo step; refused, with a hint, if it breaks a rule. */
export function changeDoc(recipe: (doc: ClassDoc) => void, renamed?: Record<string, string>): boolean {
  const canvas = docOf('class'), before = classesOf(canvas), after = produce(before, recipe);
  if (after === before) return true;
  const next = withClasses(canvas, after, renamed);
  const broken = brokenRules(next, catalogueFor(next));
  if (broken.length) { hint(broken[0].charAt(0).toUpperCase() + broken[0].slice(1), 2600); return false; }
  change('class', d => { d.shapes = next.shapes as typeof d.shapes; });
  return true;
}
