/**
 * The style controls, built from the style sets: each field gets a control chosen by its type (swatches for a
 * colour, a toggle for yes-or-no, buttons for a few choices, a list for more). A field added to a set shows up
 * here without new code. A field set at this level shows a reset, which puts it back to inheriting.
 */
import type { StyleField, Style } from '../../core/style';
import { styleFields, canvasStyleFields } from '../../core/style';
import { catalogue } from '../../domain/freeform';
import { CONTAINER_COLORS, type ContainerColor } from '../../domain/model';
import { useDoc } from '../shared';
import { styleCanvas, styleShapes } from './actions';
import { canvasStyleOf, definitionOf, findShape, styleOf } from './model';

const styles = catalogue.styles!;
type Choices = { choices?: readonly string[] };

/** Which section a field goes in, and what it is called there. A field not listed goes in "More". */
const PLACE: Record<string, [section: string, label: string]> = {
  background: ['Background', 'Pattern'], backgroundColor: ['Background', 'Tint'],
  fillColor: ['Fill', 'Colour'], fillMode: ['Fill', 'Style'],
  lineColor: ['Line', 'Colour'], lineWidth: ['Line', 'Width'], lineDash: ['Line', 'Dash'],
  startMarker: ['Ends', 'Start'], endMarker: ['Ends', 'End'],
  textColor: ['Text', 'Colour'], font: ['Text', 'Font'], textSize: ['Text', 'Size'], bold: ['Text', 'Bold'], italic: ['Text', 'Italic'], align: ['Text', 'Align'],
};
const ORDER = ['Background', 'Fill', 'Line', 'Ends', 'Text', 'More'];
const words = (v: string) => (v.charAt(0).toUpperCase() + v.slice(1)).replace(/-/g, ' ');

/** The style of the selected shapes. Shows the first one's values; a change goes to every one that takes it. */
export function ShapeStyle({ ids }: { ids: string[] }) {
  const d = useDoc('freeform');
  const shapes = ids.map(id => findShape(d, id)).filter(s => !!s);
  if (!shapes.length) return null;
  const fields = unique(shapes.flatMap(s => styleFields(definitionOf(s), styles)));
  const shown = (name: string) => styleOf(d, shapes.find(s => styleFields(definitionOf(s), styles).some(f => f.name === name)) ?? shapes[0])[name];
  const own = (name: string) => shapes.some(s => s.style?.[name] !== undefined);
  return <Sections fields={fields} value={shown} own={own} set={set => styleShapes(ids, set)} />;
}

/** The canvas's own style and the defaults for every shape on it. */
export function CanvasStyle() {
  const d = useDoc('freeform');
  const drawn: Style = { ...canvasStyleOf(d) };
  const fields = canvasStyleFields(styles);
  const value = (name: string) => d.style?.[name] ?? drawn[name] ?? fields.find(f => f.name === name)?.appDefault;
  return <Sections fields={fields} value={value} own={name => d.style?.[name] !== undefined} set={styleCanvas} defaults />;
}

/** `defaults`: these are the canvas's defaults for its shapes, so the shape sections say so. */
function Sections({ fields, value, own, set, defaults }: { fields: StyleField[]; value: (name: string) => unknown; own: (name: string) => boolean; set: (s: Record<string, unknown>) => void; defaults?: boolean }) {
  const bySection = new Map<string, StyleField[]>();
  for (const f of fields) { const section = PLACE[f.name]?.[0] ?? 'More'; bySection.set(section, [...(bySection.get(section) ?? []), f]); }
  return <>{ORDER.filter(s => bySection.has(s)).map(section => (
    <div key={section} className="ff-style" data-style-section={section}>
      <div className="cl-sec">{section === 'Background' ? 'Canvas' : defaults ? `Default ${section.toLowerCase()}` : section}</div>
      <div className="look">
        {bySection.get(section)!.map(f => <Row key={f.name} field={f} value={value(f.name)} own={own(f.name)} set={set} />)}
      </div>
    </div>
  ))}</>;
}

function Row({ field, value, own, set }: { field: StyleField; value: unknown; own: boolean; set: (s: Record<string, unknown>) => void }) {
  const label = PLACE[field.name]?.[1] ?? words(field.name);
  const choices = (styles.types[field.type] as Choices | undefined)?.choices ?? [];
  const pick = (v: unknown) => set({ [field.name]: v });
  let control;
  if (field.type === 'color') {
    control = <span className="swatches">{choices.map(c => {
      const p = CONTAINER_COLORS[c as ContainerColor];
      return <button type="button" key={c} className={'swatch' + (value === c ? ' on' : '')} data-style={field.name} data-value={c} title={words(c)} aria-label={words(c)} aria-pressed={value === c}
        style={{ '--sw': p ? `hsl(${p.h} ${p.s}% 55%)` : 'var(--panel-2)' } as React.CSSProperties} onClick={() => pick(c)} />;
    })}</span>;
  } else if (field.type === 'yes-no') {
    control = <span className="seg"><button type="button" data-style={field.name} data-value={String(!value)} className={value ? 'on' : ''} aria-pressed={!!value} onClick={() => pick(!value)}>{value ? 'On' : 'Off'}</button></span>;
  } else if (choices.length <= 4) {
    control = <span className="seg">{choices.map(c => <button type="button" key={c} data-style={field.name} data-value={c} className={value === c ? 'on' : ''} aria-pressed={value === c} onClick={() => pick(c)}>{words(c)}</button>)}</span>;
  } else {
    control = <select data-style={field.name} value={String(value)} onChange={e => pick(e.target.value)}>{choices.map(c => <option key={c} value={c}>{words(c)}</option>)}</select>;
  }
  return (
    <div className="look-row">
      <span className="look-l">{label}{own && <button type="button" className="ff-reset" data-style-reset={field.name} title="Set here: reset to inherited" aria-label={`Reset ${label}`} onClick={() => pick(null)}>↺</button>}</span>
      {control}
    </div>
  );
}

const unique = (fields: StyleField[]) => [...new Map(fields.map(f => [f.name, f])).values()];
