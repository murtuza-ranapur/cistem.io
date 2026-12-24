/**
 * A shape's properties as fields, for the details panel of any canvas.
 *
 * Which fields there are is read from the shape's definition on this canvas (its blueprint, and what the canvas's
 * kind adds to it): every property that has a label is a field, by its type, with its options and limits. Nothing
 * here knows a property by name. A kind's panel puts these fields among its own, or leaves them to the screen's.
 */
import type { PropertyDefinition, Shape } from '../../core/model';
import { setProperty } from '../../core/edits';
import { fieldsOf, propertyValue } from '../../core/properties';
import { catalogueFor } from '../../kinds';
import { useEditor } from '../../store/editor';
import * as history from '../../store/history';
import { CheckField, NumberField, SelectField, TextField } from '../../ui/fields';
import { apply } from './actions';
import type { FreeDoc } from '../../domain/freeform';

/** The fields of one shape. `only` leaves some out (a system's load numbers while load is not shown). */
export function PropertyFields({ shape, only }: { shape: Shape; only?: (p: PropertyDefinition) => boolean }) {
  const kind = useEditor(s => (s.open.doc as FreeDoc).kind);
  const definition = catalogueFor({ kind }).definitions[shape.definition];
  const save = (name: string, value: unknown) => { apply(setProperty(shape.id, name, value)); };
  return <>{fieldsOf(definition, only).map(p => <PropertyField key={p.name} p={p} value={propertyValue(shape, definition, p.name)} onSave={save} />)}</>;
}

/**
 * The fields of one shape as a section of a panel, for a kind's own panel to end with: so a shape's fields are
 * there on every canvas, whatever else its panel shows. Nothing is drawn for a shape with no field left to show.
 * `only` leaves out the properties the panel edits with tools of its own.
 */
export function PropertySection({ shape, only }: { shape: Shape; only?: (p: PropertyDefinition) => boolean }) {
  const kind = useEditor(s => (s.open.doc as FreeDoc).kind);
  if (!fieldsOf(catalogueFor({ kind }).definitions[shape.definition], only).length) return null;
  // one visit to a field is one undo step
  return <div className="tab"><div className="props" onFocus={() => history.begin()} onBlur={() => history.end()}><PropertyFields shape={shape} only={only} /></div></div>;
}

function PropertyField({ p, value, onSave }: { p: PropertyDefinition; value: unknown; onSave: (name: string, value: unknown) => void }) {
  const common = { path: p.name, label: p.label!, wide: p.wide };
  if (p.type === 'number') return <NumberField {...common} value={value} min={p.min} max={p.max} step={p.step} onSave={onSave} />;
  if (p.type === 'yes-no') return <CheckField {...common} value={!!value} onSave={onSave} />;
  if (p.options) return <SelectField {...common} value={String(value ?? p.options[0] ?? '')} options={p.options} labelOf={o => p.optionLabels?.[o] ?? o} onSave={onSave} />;
  return <TextField {...common} value={String(value ?? '')} placeholder={p.placeholder} onSave={onSave} />;
}
