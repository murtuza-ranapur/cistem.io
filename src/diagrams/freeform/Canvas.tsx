/** The free-form canvas: every shape drawn from the core model, lines and their handles, the empty state, typing a label in place. */
import { Fragment, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { isLine, type Shape } from '../../core/model';
import { useEditor, isSelected } from '../../store/editor';
import { Surface } from '../../ui/Surface';
import { docOf, InlineEdit, useDoc } from '../shared';
import { addPictures, addShape, setText, stopLabel } from './actions';
import { placeOn, textMark, type TextMark, type TextPlace } from './textMarks';
import { picturesIn } from './pictures';
import { pointer } from './ui';
import { toWorld } from '../../store/viewport';
import { kindDrawn, layerDrawn, handlingFor, boxesOf, canvasStyleOf, definitionOf, dotSides, findShape, pointsOf, styleOf, withHanging } from './model';
import { routeLength, routeMiddle, routePath } from './route';
import { lineRenderers } from './renderers';
import { drawnLine } from './routes';
import { backgroundOf } from './look';
import { FreeMarkers, LineHandles, LineView, Ports, ResizeHandles, ShapeView } from './ShapeView';
import { useFreeUi } from './ui';
import { freeformIntents, withKind } from './intents';
import { kindViews } from './kindView';
import { StyleBar } from './StyleBar';

const never = () => () => {}, nothing = () => undefined;

/** What a screen reader is told the canvas is. */
const LABEL: Record<string, string> = { freeform: 'Free-form diagram', class: 'Class diagram', sequence: 'Sequence diagram' };

export function Canvas() {
  const d = useDoc('freeform');
  // a kind that draws its own shapes its own way (a sequence, a system) gives a layer and says what presses on it mean
  const view = kindViews[d.kind];
  const intents = useMemo(() => (view ? withKind(freeformIntents, view) : freeformIntents), [view]);
  const own = kindDrawn(d), layer = layerDrawn(d);
  const resizeOf = (s: Shape) => handlingFor(d, s).resize;
  const selection = useEditor(s => s.selection);
  const k = useEditor(s => s.view.k);
  const drawing = useFreeUi(s => s.drawing);
  const hover = useFreeUi(s => s.hover);
  const dropInto = useFreeUi(s => s.dropInto);
  const marquee = useFreeUi(s => s.marquee), hold = useFreeUi(s => s.hold);
  usePictures();
  // where everything is drawn: worked out from the document, never stored
  const boxes = useMemo(() => boxesOf(d), [d]);
  // what hangs below the kind's shapes can come and go without the diagram changing, and lines join it: draw again then
  useSyncExternalStore(view?.hangs?.subscribe ?? never, view?.hangs?.now ?? nothing);
  const hanging = withHanging(d, boxes);
  // handles on the one selected shape or line
  const picked = selection?.type === 'shape' && selection.ids.length === 1 ? findShape(d, selection.ids[0]) : undefined;
  // a dashed outline round the group of what is selected: the whole group, or the one a member was picked out of
  const groupBox = useMemo(() => {
    const first = selection?.type === 'shape' ? findShape(d, selection.ids[0]) : undefined;
    if (!first?.groupId) return null;
    const members = d.shapes.filter(s => s.groupId === first.groupId).map(s => boxes.get(s.id)).filter((b): b is NonNullable<typeof b> => !!b);
    if (members.length < 2) return null;
    const x = Math.min(...members.map(b => b.x)), y = Math.min(...members.map(b => b.y));
    return { x, y, width: Math.max(...members.map(b => b.x + b.width)) - x, height: Math.max(...members.map(b => b.y + b.height)) - y };
  }, [d, boxes, selection]);

  // the one shape the kind wants over the others
  const top = (view?.onTop?.(selection?.type === 'shape' ? selection.ids[0] ?? null : null) ?? null);
  /** A frame the screen draws, on a canvas whose kind draws its own layer: drawn before the layer, so the kind's lines run over it. */
  const behind = (s: Shape) => !isLine(s) && !!definitionOf(s)?.canContain && !layer.has(s.id);
  /** A line the kind wants under its shapes. */
  const below = (s: Shape) => isLine(s) && !layer.has(s.id) && !!view?.under?.(s);
  const drawShape = (s: Shape) => {
    const on = isSelected(selection, 'shape', s.id);
    if (isLine(s)) {
      const l = drawnLine(d, s, boxes), name = definitionOf(s)?.renderer, own = name ? lineRenderers[name] : undefined;
      // a kind of line with a renderer is painted by it, along the route the screen gives it
      if (own) return <Fragment key={s.id}>{own.draw(s, { ...l, d: routePath(l.points, l.run, l.sides), middle: routeMiddle(l.points, l.run, l.sides), length: routeLength(l.points, l.run, l.sides) })}</Fragment>;
      return <LineView key={s.id} line={s} points={l.points} sides={l.sides} style={styleOf(d, s)} on={on} />;
    }
    const box = boxes.get(s.id);
    return box ? <ShapeView key={s.id} shape={s} definition={definitionOf(s)} box={box} style={styleOf(d, s)} on={on} target={drawing?.over === s.id || dropInto === s.id} /> : null;
  };

  return (
    <>
      <Surface id="ffSvg" worldId="ffWorld" label={LABEL[d.kind] ?? 'Diagram'} defs={<><FreeMarkers />{view?.defs}</>} background={backgroundOf(canvasStyleOf(d))}
        intents={intents}
        onPointerLeave={() => useFreeUi.setState({ hover: null })}>
        {/* a frame round part of what the kind draws sits behind it, as a frame sits behind what is in it */}
        {view && d.shapes.map(s => (behind(s) ? drawShape(s) : null))}
        {view?.under && d.shapes.map(s => (below(s) ? drawShape(s) : null))}
        {view && <view.Layer />}
        {/* the list is the drawing order: the last shape is on top */}
        {d.shapes.map(s => {
          // the kind's layer has drawn its own
          if (layer.has(s.id) || s.id === top) return null;
          if (view && (behind(s) || below(s))) return null;
          return drawShape(s);
        })}
        {top && findShape(d, top) && drawShape(findShape(d, top)!)}
        {view?.Top && <view.Top />}
        {!drawing && [...new Set([hover, picked && !isLine(picked) ? picked.id : null])].map(id => {
          const s = id ? findShape(d, id) : undefined, box = s && boxes.get(s.id);
          // every shape that can be joined, whichever layer draws it
          return s && box && !isLine(s) && definitionOf(s)?.connectable ? <Ports key={s.id} id={s.id} box={box} below={hanging.get(s.id)!.height - box.height} k={k} sides={dotSides(d, s)} /> : null;
        })}
        {/* a line its kind draws runs where the kind routes it: no ends or bends to drag */}
        {picked && isLine(picked) && !own.has(picked.id) && <LineHandles points={pointsOf(d, picked, boxes)} adds={drawnLine(d, picked, boxes).adds} k={k} />}
        {/* the handles its kind allows: both ways, its sides only (a card), or none (as big as what is inside it) */}
        {picked && !isLine(picked) && !drawing && !dropInto && boxes.get(picked.id) && resizeOf(picked) !== 'none'
          && <ResizeHandles box={boxes.get(picked.id)!} k={k} only={resizeOf(picked) as 'both' | 'width'} />}
        {groupBox && <rect className={'ff-group' + (picked ? ' picked' : '')} x={groupBox.x - 6 / k} y={groupBox.y - 6 / k} width={groupBox.width + 12 / k} height={groupBox.height + 12 / k} />}
        {hold && !marquee && <circle className="hold-ring" cx={hold.x} cy={hold.y} r={10 / k} />}
        {marquee && <rect className="marquee" x={marquee.x} y={marquee.y} width={marquee.width} height={marquee.height} />}
        {drawing && <line className="ff-ghost" x1={drawing.from.x} y1={drawing.from.y} x2={drawing.to.x} y2={drawing.to.y} markerEnd="url(#ffArrow)" />}
      </Surface>
      {view?.Empty ? <view.Empty /> : !d.shapes.length && (
        <div id="ffEmpty">
          <strong>Empty free-form diagram</strong>
          <span>Add shapes from the left, or drag one onto the canvas.<br />Drag from the dot on a shape's side to draw a line. Double-click anything to type on it.</span>
          <button type="button" className="small primary" id="ffStart" onClick={() => addShape('rectangle')}>Add a rectangle</button>
        </div>
      )}
      <LabelEditor />
      {view?.Overlay && <view.Overlay />}
      <StyleBar />
    </>
  );
}

/** How a text with no drawn mark to read is typed: a label in the canvas's own letters. */
const PLAIN = { fontSize: 13, line: 18, weight: '500' };

/**
 * The text box, while one of a shape's texts is typed: laid over the text where it is drawn (the element marked
 * `data-text`, read as the browser drew it) and showing the same letters, while the drawn ones are hidden. A
 * text with no mark is typed over the middle of the shape, or of a line.
 */
function LabelEditor() {
  const id = useFreeUi(s => s.editing), text = useFreeUi(s => s.editingText);
  const d = useDoc('freeform');
  const view = useEditor(s => s.view);
  const shape = id ? findShape(d, id) : undefined;
  const [at, setAt] = useState<{ place: TextPlace; mark?: TextMark } | null>(null);
  // read once the drawing is on the page, then on every frame while it is typed: the box stays on the text as
  // it moves under it (zoom, pan, an edit, a shape still settling into place)
  useLayoutEffect(() => {
    if (!shape) { setAt(null); return; }
    const svg = document.getElementById('ffSvg');
    let mark: TextMark | undefined;
    const read = (): TextPlace | null => {
      // the drawn letters are hidden while the box shows them; a shape drawn afresh is found and hidden again
      if (!mark?.el.isConnected) { mark = textMark(shape.id, text); mark?.el.setAttribute('data-typing', ''); }
      const stage = svg?.parentElement?.getBoundingClientRect();
      const on = mark && stage ? placeOn(mark, stage) : null;
      if (on) return on;
      let m;
      if (isLine(shape)) { const l = drawnLine(d, shape); m = routeMiddle(l.points, l.run, l.sides); }
      else { const b = boxesOf(d).get(shape.id); if (!b) return null; m = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }
      const cs = svg ? getComputedStyle(svg) : undefined, line = PLAIN.line * view.k;
      return {
        x: m.x * view.k + view.x, align: 'center', y: m.y * view.k + view.y, grows: 'both', line, content: line,
        fontSize: PLAIN.fontSize * view.k, fontFamily: cs?.fontFamily ?? 'inherit', fontWeight: PLAIN.weight, fontStyle: 'normal', letterSpacing: 0, textTransform: 'none',
        color: 'var(--fg)', ...(isLine(shape) && { halo: { color: 'var(--bg)', width: 2.5 * view.k } }),
      };
    };
    let last = '', frame = 0;
    const place = () => {
      const now = read(), key = JSON.stringify(now);
      if (key !== last) { last = key; setAt(now ? { place: now, mark } : null); }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => { cancelAnimationFrame(frame); mark?.el.removeAttribute('data-typing'); };
  }, [shape, text, d, view.k, view.x, view.y]);
  if (!shape || !at) return null;
  const value = text === 'label' ? shape.label ?? '' : String(shape.properties?.[text] ?? '');
  // a shape with no marked text is a plain one: its label may be cleared, and may run over several lines
  const { place, mark } = at;
  return <InlineEdit key={shape.id + ':' + text} id="ffEdit" value={value} place={place}
    allowEmpty={!mark?.required} multiline={mark ? mark.lines : true} list={mark?.list} ariaLabel="Label"
    onCommit={v => { stopLabel(); setText(shape.id, text, v); }} onCancel={stopLabel} />;
}

/**
 * Pictures pasted (⌘V) or dropped onto the canvas become image shapes: pasted ones where the pointer is, dropped
 * ones where they land. Only while typing nowhere, and only when what was pasted holds a picture; anything else
 * is left to the usual paste.
 */
function usePictures() {
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    // a kind can take pictures itself (a system makes one a component's logo)
    const theKinds = () => !!kindViews[docOf('freeform').kind]?.takesPictures;
    const onPaste = (ev: ClipboardEvent) => {
      const files = picturesIn(ev.clipboardData);
      if (!files.length || typing(ev.target) || theKinds()) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      void addPictures(files, pointer.at ?? undefined);
    };
    const svg = document.getElementById('ffSvg');
    const over = (ev: DragEvent) => { if ([...(ev.dataTransfer?.items ?? [])].some(i => i.kind === 'file')) ev.preventDefault(); };
    const drop = (ev: DragEvent) => {
      const files = picturesIn(ev.dataTransfer); if (!files.length || theKinds()) return;
      ev.preventDefault();
      void addPictures(files, toWorld(ev.clientX, ev.clientY));
    };
    document.addEventListener('paste', onPaste, true);
    svg?.addEventListener('dragover', over); svg?.addEventListener('drop', drop);
    return () => { document.removeEventListener('paste', onPaste, true); svg?.removeEventListener('dragover', over); svg?.removeEventListener('drop', drop); };
  }, []);
}
