/**
 * The style toolbar: it floats above the selected shapes or lines, so styling happens where you are looking.
 * One colour colours a shape (its fill and its border) or a line. The fill, border, text and line-end buttons
 * open small pop-overs; "More" has the separate border and text colours and a reset. A change goes to every
 * selected shape that takes it, as one undo step.
 */
import type { Shape } from '../../core/model';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isLine } from '../../core/model';
import { styleFields } from '../../core/style';
import { styles } from '../../styles';
import { route, size } from '../../styles/types';
import { useEditor } from '../../store/editor';
import { useDoc } from '../shared';
import { styleShapes } from './actions';
import { boxesOf, definitionOf, findShape, styleOf, kindDrawn } from './model';
import { drawnLine } from './routes';
import { useFreeUi } from './ui';
import { AlignGlyph, Choices, DashGlyph, FillGlyph, HatchGlyph, LookGlyph, MarkGlyph, MARKS, PlaceGlyph, Popover, RouteGlyph, Swatches, swatchCss, WidthGlyph, words } from './stylePieces';

const BAR_H = 44;

export function StyleBar() {
  const d = useDoc('freeform');
  const selection = useEditor(s => s.selection);
  const view = useEditor(s => s.view);
  const { editing, drawing, busy, marquee } = useFreeUi();
  const ids = selection?.type === 'shape' ? selection.ids : [];
  // a shape its kind's layer draws is styled in that kind's panel, for now: the layer does not read these styles yet
  const drawn = kindDrawn(d);
  const shapes = ids.map(id => findShape(d, id)).filter((s): s is Shape => !!s && !drawn.has(s.id));
  // kept clear of the details panel and the window's edges: measured once drawn, then nudged sideways
  const bar = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(0);

  // where it goes: centred above what is selected, or below it when there's no room above
  const at = useMemo(() => {
    if (!shapes.length) return null;
    const boxes = boxesOf(d), xs: number[] = [], ys: number[] = [];
    for (const s of shapes) {
      if (isLine(s)) for (const p of drawnLine(d, s, boxes).points) { xs.push(p.x); ys.push(p.y); }
      else { const b = boxes.get(s.id); if (b) { xs.push(b.x, b.x + b.width); ys.push(b.y, b.y + b.height); } }
    }
    if (!xs.length) return null;
    const left = Math.min(...xs) * view.k + view.x, right = Math.max(...xs) * view.k + view.x;
    const top = Math.min(...ys) * view.k + view.y, bottom = Math.max(...ys) * view.k + view.y;
    // above, it is placed by its bottom edge: on a narrow screen it wraps onto a second row, and must still clear the selection
    const above = top - BAR_H - 22 > 8;
    return { x: Math.max(8, (left + right) / 2), y: above ? top - 22 : bottom + 22, above };
  }, [d, shapes, view]);
  const hidden = !at || editing || drawing || busy || marquee;
  useLayoutEffect(() => {
    const el = bar.current; if (!el) { setNudge(0); return; }
    if (!el.offsetParent) return;                       // not shown (a narrow screen has the bottom bar instead): nothing to keep clear of
    const r = el.getBoundingClientRect(), base = r.left - nudge;
    const left = el.parentElement?.getBoundingClientRect().left ?? 0;
    // the details panel is only in the way when it stands beside the canvas; on a narrow screen it lies along the bottom
    const panel = document.getElementById('inspector'), p = panel && !panel.classList.contains('closed') ? panel.getBoundingClientRect() : null;
    const beside = p && p.left > left + 8 && p.top < r.bottom && p.bottom > r.top;
    const right = (p && beside ? Math.min(p.left, window.innerWidth) : window.innerWidth) - 8;
    // too far right: pull it back; and the left edge wins, so a bar wider than the room never starts off-screen
    const want = Math.max(left + 8 - base, base + r.width > right ? right - r.width - base : 0);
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
    <div className={'ff-stylebar' + (at.above ? ' above' : '')} role="toolbar" aria-label="Style" ref={bar} style={{ left: at.x + nudge, top: at.y }} onPointerDown={e => e.stopPropagation()}>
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
      {takes('route') && <Popover label="How the line runs" opens="route" button={<><RouteGlyph run={String(value('route'))} /><Caret /></>}>
        {close => <Choices field="route" value={value('route')} options={route.choices} pick={v => { set({ route: v }); close(); }} glyph={v => <RouteGlyph run={v} />} />}
      </Popover>}
      {hasLine && <span className="sb-sep" />}
      {hasLine && <Popover label={hasEnds && !hasFill ? 'Line' : 'Border'} opens="lineDash lineWidth" button={<DashGlyph dash={String(value('lineDash'))} />}>
        {() => <div className="sb-rows">
          <Choices field="lineDash" value={value('lineDash')} options={['solid', 'dashed', 'dotted']} pick={v => set({ lineDash: v })} glyph={v => <DashGlyph dash={v} />} />
          <Choices field="lineWidth" value={value('lineWidth')} options={['thin', 'medium', 'thick']} pick={v => set({ lineWidth: v })} glyph={v => <WidthGlyph width={v} />} />
        </div>}
      </Popover>}
      <Popover label="Text" opens="font textSize align labelPosition" button={<span className="sb-aa">Aa</span>}>
        {() => <div className="sb-rows">
          <Choices field="font" value={value('font')} options={['sans', 'serif', 'mono', 'comic', 'hand']} pick={v => set({ font: v })} glyph={v => <span className={'sb-font f-' + v}>Aa</span>} />
          <Choices field="textSize" value={value('textSize')} options={size.choices} pick={v => set({ textSize: v })} glyph={v => <span className="sb-size">{v[0].toUpperCase()}</span>} />
          <Choices field="align" value={value('align')} options={['left', 'centre', 'right']} pick={v => set({ align: v })} glyph={v => <AlignGlyph align={v} />} />
          {takes('labelPosition') && <Choices field="labelPosition" value={value('labelPosition')} options={hasEnds ? ['above', 'middle', 'below'] : ['above', 'top', 'middle', 'bottom', 'below']} pick={v => set({ labelPosition: v })} glyph={v => <PlaceGlyph at={v} />} />}
        </div>}
      </Popover>
      <button type="button" className={'sb-btn sb-b' + (value('bold') ? ' on' : '')} data-style="bold" data-value={String(!value('bold'))} aria-pressed={!!value('bold')} aria-label="Bold" title="Bold" onClick={() => set({ bold: !value('bold') })}>B</button>
      <button type="button" className={'sb-btn sb-i' + (value('italic') ? ' on' : '')} data-style="italic" data-value={String(!value('italic'))} aria-pressed={!!value('italic')} aria-label="Italic" title="Italic" onClick={() => set({ italic: !value('italic') })}>I</button>
      <span className="sb-sep" />
      <Popover label="More style" opens="look fillStyle lineColor textColor reset" button={<span className="sb-more">⋯</span>} className="sb-right">
        {close => <div className="sb-rows wide">
          {takes('look') && <><span className="sb-cap">Look</span>
            <Choices field="look" value={value('look')} options={['clean', 'sketch']} pick={v => set({ look: v })} glyph={v => <LookGlyph look={v} />} /></>}
          {hasFill && value('look') === 'sketch' && <><span className="sb-cap">Fill by hand</span>
            <Choices field="fillStyle" value={value('fillStyle')} options={['hatch', 'cross-hatch', 'dots', 'zigzag', 'solid']} pick={v => set({ fillStyle: v })} glyph={v => <HatchGlyph fill={v} />} /></>}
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
