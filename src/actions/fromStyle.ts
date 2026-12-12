/**
 * Actions from style: one for each style field the selected shapes take, in the catalogue's order. Its choices
 * are the field's type's choices; doing it sets the field on every selected shape that takes it.
 *
 * First comes "colour", the one made of more than one field: a single colour for a shape's fill and border, a
 * line's line, or text's text.
 */
import { setStyle } from '../core/edits';
import type { Canvas, Shape } from '../core/model';
import type { Catalogue } from '../core/properties';
import { drawnStyle, styleFields, type StyleField, type Styles } from '../core/style';
import type { Action } from './action';

/** fillColor → "Fill colour" */
const called = (name: string) => { const words = name.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/\bcolor\b/, 'colour'); return words.charAt(0).toUpperCase() + words.slice(1); };
const choicesOf = (field: StyleField, styles: Styles): readonly unknown[] => (styles.types[field.type] as { choices?: readonly unknown[] } | undefined)?.choices ?? (field.type === 'yes-no' ? [true, false] : []);

export function fromStyle(canvas: Canvas, shapes: Shape[], catalogue: Catalogue): Action[] {
  const styles = catalogue.styles; if (!styles) return [];
  const takes = new Map(shapes.map(s => [s.id, new Set(styleFields(catalogue.definitions[s.definition], styles).map(f => f.name))]));
  const taking = (name: string) => shapes.filter(s => takes.get(s.id)!.has(name));
  /** What is drawn now, on the first selected shape that takes the field. */
  const drawn = (name: string) => { const s = taking(name)[0]; return s && drawnStyle(s, canvas, catalogue.definitions[s.definition], styles)[name]; };

  const actions: Action[] = [];
  // one colour: the fill and the border of a shape that has them, the line of a line; text's own colour otherwise
  const main = ['fillColor', 'lineColor', 'textColor'].find(n => taking(n).length);
  if (main) actions.push({
    id: 'colour', label: 'Colour', group: 'colour', choices: choicesOf(styles.fields[main], styles), current: drawn(main),
    edits: c => shapes.flatMap(s => {
      const mine = takes.get(s.id)!, set = mine.has('fillColor') || mine.has('lineColor') ? ['fillColor', 'lineColor'].filter(n => mine.has(n)) : mine.has('textColor') ? ['textColor'] : [];
      return set.length ? [setStyle(s.id, Object.fromEntries(set.map(n => [n, c ?? null])))] : [];
    }),
  });
  for (const field of Object.values(styles.fields)) {
    if (field.for !== 'shape' || !taking(field.name).length) continue;
    // a field that only matters alongside another (how a hand-drawn shape is filled) waits for it
    if (field.when && !Object.entries(field.when).every(([other, value]) => drawn(other) === value)) continue;
    actions.push({
      id: 'style:' + field.name, label: called(field.name), group: field.group ?? 'style', field, choices: choicesOf(field, styles), current: drawn(field.name),
      edits: c => taking(field.name).map(s => setStyle(s.id, { [field.name]: c ?? null })),
    });
  }
  return actions;
}
