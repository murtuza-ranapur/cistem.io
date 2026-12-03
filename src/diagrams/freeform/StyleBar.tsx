/**
 * The style toolbar: it floats above the selected shapes or lines, so styling happens where you are looking.
 * One colour colours a shape (its fill and its border) or a line. The fill, border, text and line-end buttons
 * open small pop-overs; "More" has the separate border and text colours and a reset. A change goes to every
 * selected shape that takes it, as one undo step.
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isLine } from '../../core/model';
import { styleFields } from '../../core/style';
import { catalogue } from '../../domain/freeform';
import { useEditor } from '../../store/editor';
import { useDoc } from '../shared';
import { styleShapes } from './actions';
import { boxesOf, definitionOf, findShape, pointsOf, styleOf } from './model';
import { useFreeUi } from './ui';
import { Choices, DashGlyph, FillGlyph, MarkGlyph, MARKS, Popover, Swatches, swatchCss, WidthGlyph, words } from './stylePieces';

const styles = catalogue.styles!;
const BAR_H = 44;

export function StyleBar() {
  const d = useDoc('freeform');
  const selection = useEditor(s => s.selection);
  const view = useEditor(s => s.view);
  const { editing, drawing, busy, marquee } = useFreeUi();
  const ids = selection?.type === 'shape' ? selection.ids : [];
  const shapes = ids.map(id => findShape(d, id)).filter(s => !!s);
  // kept clear of the details panel and the window's edges: measured once drawn, then nudged sideways
  const bar = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(0);

  // where it goes: centred above what is selected, or below it when there's no room above
  const at = useMemo(() => {
    if (!shapes.length) return null;
    const boxes = boxesOf(d), xs: number[] = [], ys: number[] = [];
    for (const s of shapes) {
      if (isLine(s)) for (const p of pointsOf(d, s, boxes)) { xs.push(p.x); ys.push(p.y); }
      else { const b = boxes.get(s.id); if (b) { xs.push(b.x, b.x + b.width); ys.push(b.y, b.y + b.height); } }
    }
    if (!xs.length) return null;
    const left = Math.min(...xs) * view.k + view.x, right = Math.max(...xs) * view.k + view.x;
    const top = Math.min(...ys) * view.k + view.y, bottom = Math.max(...ys) * view.k + view.y;
    const above = top - BAR_H - 22;
    return { x: Math.max(8, (left + right) / 2), y: above > 8 ? above : bottom + 22 };
  }, [d, shapes, view]);
  const hidden = !at || editing || drawing || busy || marquee;
  useLayoutEffect(() => {
    const el = bar.current; if (!el) { setNudge(0); return; }
    const r = el.getBoundingClientRect(), base = r.left - nudge;
    const panel = document.getElementById('inspector'), open = panel && !panel.classList.contains('closed') ? panel.getBoundingClientRect().left : window.innerWidth;
    const right = Math.min(open, window.innerWidth) - 8, left = el.parentElement?.getBoundingClientRect().left ?? 0;
    const want = base + r.width > right ? right - r.width - base : base < left + 8 ? left + 8 - base : 0;
    if (Math.abs(want - nudge) > 1) setNudge(want);
  });
  if (hidden || !at) return null;

  const takes = (name: string) => shapes.some(s => styleFields(definitionOf(s), styles).some(f => f.name === name));
  // what to show for a field: the first selected shape that has it
  const value = (name: string) => { const s = shapes.find(x => styleFields(definitionOf(x), styles).some(f => f.name === name)); return s ? styleOf(d, s)[name] : undefined; };
  const set = (values: Record<string, unknown>) => styleShapes(ids, values);
  const hasFill = takes('fillColor'), hasEnds = takes('endMarker');
  const hasLine = takes('lineColor');
  const colour = hasFill ? value('fillColor') : hasLine ? value('lineColor') : value('textColor');
  // one colour: a box's fill and border, a line's line, text's text
  const paint = (c: string) => styleShapes(ids, t => t.has('fillColor') || t.has('lineColor') ? { fillColor: c, lineColor: c } : { textColor: c });
  const anyOwn = shapes.some(s => s.style && Object.keys(s.style).length);

  return (
    <div className="ff-stylebar" role="toolbar" aria-label="Style" ref={bar} style={{ left: at.x + nudge, top: at.y }} onPointerDown={e => e.stopPropagation()}>
      <Popover label="Colour" opens="color" button={<><span className="sb-dot" style={{ '--sw': swatchCss(colour) } as React.CSSProperties} /><Caret /></>}>
        {close => <Swatches field="color" value={colour} pick={c => { paint(c); close(); }} />}
      </Popover>
      {hasFill && <Choices field="fillMode" value={value('fillMode')} options={['tint', 'solid', 'outline']} pick={v => set({ fillMode: v })} glyph={m => <FillGlyph mode={m} />} />}
      {hasEnds && <>
        <span className="sb-sep" />
        <Popover label="Start of the line" opens="startMarker" button={<><MarkGlyph kind={String(value('startMarker'))} start /><Caret /></>}>
          {close => <MarkList field="startMarker" value={value('startMarker')} start pick={k => { set({ startMarker: k }); close(); }} />}
        </Popover>
        <button type="button" className="sb-btn" data-action="swap-ends" title="Swap the ends" aria-label="Swap the ends"
          onClick={() => set({ startMarker: value('endMarker'), endMarker: value('startMarker') })}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 7h13l-4-4M17 17H4l4 4" /></svg>
        </button>
        <Popover label="End of the line" opens="endMarker" button={<><MarkGlyph kind={String(value('endMarker'))} /><Caret /></>}>
          {close => <MarkList field="endMarker" value={value('endMarker')} pick={k => { set({ endMarker: k }); close(); }} />}
        </Popover>
      </>}
      {hasLine && <span className="sb-sep" />}
      {hasLine && <Popover label={hasEnds && !hasFill ? 'Line' : 'Border'} opens="lineDash lineWidth" button={<DashGlyph dash={String(value('lineDash'))} />}>
        {() => <div className="sb-rows">
          <Choices field="lineDash" value={value('lineDash')} options={['solid', 'dashed', 'dotted']} pick={v => set({ lineDash: v })} glyph={v => <DashGlyph dash={v} />} />
          <Choices field="lineWidth" value={value('lineWidth')} options={['thin', 'medium', 'thick']} pick={v => set({ lineWidth: v })} glyph={v => <WidthGlyph width={v} />} />
        </div>}
      </Popover>}
      <Popover label="Text" opens="font textSize align labelPosition" button={<span className="sb-aa">Aa</span>}>
        {() => <div className="sb-rows">
          <Choices field="font" value={value('font')} options={['sans', 'serif', 'mono', 'hand']} pick={v => set({ font: v })} glyph={v => <span className={'sb-font f-' + v}>Aa</span>} />
          <Choices field="textSize" value={value('textSize')} options={['small', 'medium', 'large']} pick={v => set({ textSize: v })} glyph={v => <span className="sb-size">{v[0].toUpperCase()}</span>} />
          <Choices field="align" value={value('align')} options={['left', 'centre', 'right']} pick={v => set({ align: v })} glyph={v => <AlignGlyph align={v} />} />
          {takes('labelPosition') && !hasEnds && <Choices field="labelPosition" value={value('labelPosition')} options={['above', 'top', 'middle', 'bottom', 'below']} pick={v => set({ labelPosition: v })} glyph={v => <PlaceGlyph at={v} />} />}
        </div>}
      </Popover>
      <button type="button" className={'sb-btn sb-b' + (value('bold') ? ' on' : '')} data-style="bold" data-value={String(!value('bold'))} aria-pressed={!!value('bold')} aria-label="Bold" title="Bold" onClick={() => set({ bold: !value('bold') })}>B</button>
      <button type="button" className={'sb-btn sb-i' + (value('italic') ? ' on' : '')} data-style="italic" data-value={String(!value('italic'))} aria-pressed={!!value('italic')} aria-label="Italic" title="Italic" onClick={() => set({ italic: !value('italic') })}>I</button>
      <span className="sb-sep" />
      <Popover label="More style" opens="lineColor textColor reset" button={<span className="sb-more">⋯</span>} className="sb-right">
        {close => <div className="sb-rows wide">
          {hasFill && hasLine && <><span className="sb-cap">Border colour</span><Swatches field="lineColor" value={value('lineColor')} pick={c => set({ lineColor: c })} /></>}
          <span className="sb-cap">Text colour</span>
          <Swatches field="textColor" value={value('textColor')} pick={c => set({ textColor: c })} />
          <button type="button" className="sb-reset" data-action="reset-style" disabled={!anyOwn}
            onClick={() => { set(Object.fromEntries(styleFieldsOf(shapes).map(n => [n, null]))); close(); }}>Use the canvas defaults</button>
        </div>}
      </Popover>
    </div>
  );

  function styleFieldsOf(list: typeof shapes) { return [...new Set(list.flatMap(s => Object.keys(s.style ?? {})))]; }
}

function MarkList({ field, value, pick, start = false }: { field: string; value: unknown; pick: (k: string) => void; start?: boolean }) {
  return (
    <div className="sb-list">
      {MARKS.map(k => (
        <button type="button" key={k} data-style={field} data-value={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => pick(k)}>
          <MarkGlyph kind={k} start={start} width={36} /><span>{words(k)}</span>
        </button>
      ))}
    </div>
  );
}
const Caret = () => <svg className="sb-caret" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
const AlignGlyph = ({ align }: { align: string }) => (
  <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
    d={{ left: 'M1 2h12M1 6h8M1 10h10', centre: 'M1 2h12M3 6h8M2 10h10', right: 'M1 2h12M5 6h8M3 10h10' }[align]} /></svg>
);
/** Where a label sits, as a picture: a box with a bar inside it (top, middle, bottom) or outside it (above, below). */
const PlaceGlyph = ({ at }: { at: string }) => {
  const y = { above: 1, top: 6.5, middle: 10, bottom: 13.5, below: 19 }[at] ?? 10;
  return (
    <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
      <rect x="2" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.2" />
      <path d={`M5 ${y}h8`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};
