/**
 * The canvas's own settings, shown in the details panel when nothing is selected: its paper, and the look every
 * shape and line on it starts with. Compact rows: a colour chip with a pop-over, then small picture buttons.
 * A row with something set on the canvas shows a reset, which hands it back to the app's defaults.
 * (Shapes and lines are styled from the toolbar that floats over them.)
 */
import type { ReactNode } from 'react';
import { canvasStyleFields } from '../../core/style';
import { catalogue } from '../../domain/freeform';
import { route, size } from '../../styles/types';
import { useDoc } from '../shared';
import { styleCanvas } from './actions';
import { canvasStyleOf } from './model';
import { Choices, DashGlyph, FillGlyph, MarkGlyph, MARKS, Popover, RouteGlyph, Swatches, swatchCss, WidthGlyph, words } from './stylePieces';

const styles = catalogue.styles!;
const APP = Object.fromEntries(canvasStyleFields(styles).map(f => [f.name, f.appDefault]));

export function CanvasStyle() {
  const d = useDoc('freeform');
  const own = d.style ?? {}, paper = canvasStyleOf(d);
  const value = (name: string) => own[name] ?? paper[name] ?? APP[name];
  const set = (values: Record<string, unknown>) => styleCanvas(values);

  return (
    <div className="ff-canvas-style">
      <Row label="Paper" fields={['background', 'backgroundColor']} own={own}>
        <Choices field="background" value={value('background')} options={['dots', 'grid', 'plain']} pick={v => set({ background: v })} glyph={v => <PaperGlyph pattern={v} />} />
        <ColourChip field="backgroundColor" label="Paper tint" value={value('backgroundColor')} set={set} />
      </Row>
      <Row label="Look" fields={['look', 'fillStyle']} own={own}>
        <Choices field="look" value={value('look')} options={['clean', 'sketch']} pick={v => set({ look: v })} glyph={v => <span className="ffc-word">{words(v)}</span>} />
        {value('look') === 'sketch' && <Choices field="fillStyle" value={value('fillStyle')} options={['hatch', 'cross-hatch', 'dots', 'zigzag', 'solid']} pick={v => set({ fillStyle: v })} glyph={v => <span className="ffc-word">{words(v)}</span>} />}
      </Row>
      <Row label="Shapes" fields={['fillColor', 'lineColor', 'fillMode']} own={own}>
        <ColourChip field="fillColor" also="lineColor" label="Shape colour" value={value('fillColor')} set={set} />
        <Choices field="fillMode" value={value('fillMode')} options={['tint', 'solid', 'outline']} pick={v => set({ fillMode: v })} glyph={m => <FillGlyph mode={m} />} />
      </Row>
      <Row label="Lines" fields={['lineWidth', 'lineDash', 'route']} own={own}>
        <Choices field="lineWidth" value={value('lineWidth')} options={['thin', 'medium', 'thick']} pick={v => set({ lineWidth: v })} glyph={v => <WidthGlyph width={v} />} />
        <Choices field="lineDash" value={value('lineDash')} options={['solid', 'dashed', 'dotted']} pick={v => set({ lineDash: v })} glyph={v => <DashGlyph dash={v} />} />
        <Choices field="route" value={value('route')} options={route.choices} pick={v => set({ route: v })} glyph={v => <RouteGlyph run={v} />} />
      </Row>
      <Row label="Line ends" fields={['startMarker', 'endMarker']} own={own}>
        <EndPicker field="startMarker" value={value('startMarker')} start set={set} />
        <span className="ffc-rule" aria-hidden="true" />
        <EndPicker field="endMarker" value={value('endMarker')} set={set} />
      </Row>
      <Row label="Text" fields={['font', 'textSize', 'textColor']} own={own}>
        <Choices field="font" value={value('font')} options={['sans', 'serif', 'mono', 'comic', 'hand']} pick={v => set({ font: v })} glyph={v => <span className={'sb-font f-' + v}>Aa</span>} />
        <Choices field="textSize" value={value('textSize')} options={size.choices} pick={v => set({ textSize: v })} glyph={v => <span className="sb-size">{v[0].toUpperCase()}</span>} />
      </Row>
    </div>
  );

  function Row({ label, fields, own, children }: { label: string; fields: string[]; own: Record<string, unknown>; children: ReactNode }) {
    const setHere = fields.some(f => own[f] !== undefined);
    return (
      <div className="ffc-row" data-style-row={label}>
        <div className="ffc-head">
          <span>{label}</span>
          {setHere && <button type="button" className="ffc-reset" data-style-reset={fields.join(' ')} title="Back to the app's defaults"
            onClick={() => set(Object.fromEntries(fields.map(f => [f, null])))}>Reset</button>}
        </div>
        <div className="ffc-controls">{children}</div>
      </div>
    );
  }
}

/** A colour chip: the swatch and its name; the pop-over picks another. `also` gets the same colour (a shape's border). */
function ColourChip({ field, also, label, value, set }: { field: string; also?: string; label: string; value: unknown; set: (v: Record<string, unknown>) => void }) {
  return (
    <Popover label={label} opens={field} className="ffc-chip" button={<><span className="sb-dot" style={{ '--sw': swatchCss(value) } as React.CSSProperties} /><span className="ffc-name">{words(String(value))}</span></>}>
      {close => <Swatches field={field} value={value} pick={c => { set({ [field]: c, ...(also && { [also]: c }) }); close(); }} />}
    </Popover>
  );
}

function EndPicker({ field, value, start = false, set }: { field: string; value: unknown; start?: boolean; set: (v: Record<string, unknown>) => void }) {
  return (
    <Popover label={start ? 'Start of every line' : 'End of every line'} opens={field} button={<MarkGlyph kind={String(value)} start={start} width={36} />}>
      {close => <div className="sb-list">{MARKS.map(k => (
        <button type="button" key={k} data-style={field} data-value={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => { set({ [field]: k }); close(); }}>
          <MarkGlyph kind={k} start={start} width={36} /><span>{words(k)}</span>
        </button>
      ))}</div>}
    </Popover>
  );
}

const PaperGlyph = ({ pattern }: { pattern: string }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <rect x="1" y="1" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeOpacity=".35" />
    {pattern === 'dots' && [5, 9, 13].flatMap(x => [5, 9, 13].map(y => <circle key={x + '-' + y} cx={x} cy={y} r=".9" fill="currentColor" />))}
    {pattern === 'grid' && <path d="M6.3 1v16M11.7 1v16M1 6.3h16M1 11.7h16" stroke="currentColor" strokeOpacity=".6" strokeWidth=".8" />}
  </svg>
);
