/**
 * The default renderer: draws any shape from its kind's outline and its label. No kind of shape has drawing
 * code of its own here; a rectangle and a cylinder go through the same few lines.
 */
import { memo } from 'react';
import type { Box, ConnectorShape, Point, Shape, ShapeDefinition, Surface } from '../../core/model';
import { labelLines, labelSize, wrapWidth } from './model';
import { aims, labelSpot, routePath, runOf, type Sides } from './route';
import { renderers } from './renderers';
import { measure, outlinePathData, outlinePieces } from '../../core/outline';
import type { Style } from '../../core/style';
import { alignAt, endLabelSpot, endMark, markLength, fillPaint, lineDash, lineHeightOf, linePaint, lineWidth, SHADE, sketchFillPaint, sketchShadePaint, textLook } from './look';
import { isSketch, seedOf, sketch, sketchLine } from './sketch';

/** Whether a kind of shape's outline goes round anything: a brace's and a rule's do not. */
const closes = (definition: ShapeDefinition) => definition.outline.steps.some(step => step.kind === 'close');

/** A shape, drawn in its drawn box (which can be bigger than the size the user chose). */
export const ShapeView = memo(function ShapeView({ shape, definition, box, style, on, target }: { shape: Shape; definition: ShapeDefinition | undefined; box: Box; style: Style; on: boolean; target?: boolean }) {
  const drawn: Shape = { ...shape, location: { x: box.x, y: box.y }, size: { width: box.width, height: box.height } };
  const cls = 'ff-shape' + (on ? ' on' : '') + (target ? ' target' : '') + (definition?.canContain ? ' holds' : '');
  // a kind of shape this app doesn't have (a file from elsewhere): keep its place and say so
  if (!definition || !definition.outline.steps.length) {
    return (
      <g className={cls + ' unknown'} data-shape={shape.id}>
        <rect className="ff-body" x={box.x} y={box.y} width={box.width} height={box.height} rx={4} />
        <text className="ff-label" x={box.x + box.width / 2} y={box.y + box.height / 2}>{shape.label ?? shape.definition}</text>
      </g>
    );
  }
  const area = definition.contentArea, renderer = definition.renderer ? renderers[definition.renderer] : undefined;
  const left = box.x + measure(area.left, box.width, drawn, definition), right = box.x + measure(area.right, box.width, drawn, definition);
  const top = box.y + measure(area.top, box.height, drawn, definition), bottom = box.y + measure(area.bottom, box.height, drawn, definition);
  const width = lineWidth(style);
  const outline = outlinePathData(drawn, definition), pieces = outlinePieces(drawn, definition), shades = pieces.filter(p => p.shade);
  return (
    <g className={cls} data-shape={shape.id}>
      {/* An outline of several pieces (a cylinder's body and the front of its rim) is filled by its first piece,
          the silhouette, so where the pieces overlap isn't left see-through; the lines are drawn over it. */}
      {/* an outline that closes nothing (a rule, a brace) has no inside to take hold of: its box is taken hold of instead */}
      {!closes(definition) && <rect className="ff-hit" x={box.x} y={box.y} width={box.width} height={box.height} fill="transparent" stroke="none" />}
      {renderer?.paintsBody ? <path className="ff-hit" d={outline} fill="transparent" stroke="none" />
        : isSketch(style)
        // by hand: the same outline, roughened; the clean outline stays, unseen, to be clicked and to show selection
        ? <>
            {sketch(outline, seedOf(shape.id), { stroke: linePaint(style), strokeWidth: width, fill: sketchFillPaint(style), fillStyle: style.fillStyle as string, dash: lineDash(style, width) })
              .map((p, i) => <path key={i} className="ff-sketch" d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill} />)}
            {/* a shaded face, by hand: crossed hatching over the fill, in the shade */}
            {shades.flatMap((piece, k) => sketch(piece.d, seedOf(shape.id + 'shade' + k), { stroke: 'none', strokeWidth: width, fill: sketchShadePaint(style), fillStyle: 'cross-hatch' })
              .map((p, i) => <path key={'s' + k + i} className="ff-sketch ff-shade" d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill} />))}
            <path className="ff-body sketched" d={outline} fill="transparent" stroke="transparent" strokeWidth={width} />
          </>
        : <>
            {pieces.length > 1 && <path className="ff-fill" d={pieces[0].d} fill={fillPaint(style)} />}
            {shades.map((piece, k) => <path key={k} className="ff-shade" d={piece.d} fill={SHADE} />)}
            <path className="ff-body" d={outline} fill={pieces.length > 1 ? 'transparent' : fillPaint(style)} stroke={linePaint(style)} strokeWidth={width} strokeDasharray={lineDash(style, width)} />
          </>}
      {renderer?.draw(shape, box)}
      {!renderer?.writesLabel && <Label text={shape.label ?? ''} style={style} width={wrapWidth(shape, definition)} box={box} inner={{ left, right, top, bottom }} muted={definition.canContain} />}
    </g>
  );
});

/**
 * A label, in as many lines as it has, where its style puts it: inside at the top, middle or bottom of the
 * content area (a frame's title sits in the strip above its content), or outside above or below the shape.
 */
function Label({ text, style, width, box, inner, muted }: { text: string; style: Style; width?: number; box: Box; inner: { left: number; right: number; top: number; bottom: number }; muted?: boolean }) {
  const lines = labelLines(text, style, width), lh = lineHeightOf(style), block = lines.length * lh, gap = 6;
  const outside = style.labelPosition === 'above' || style.labelPosition === 'below';
  const across = outside ? alignAt(style, box.x, box.x + box.width) : alignAt(style, inner.left, inner.right);
  // the middle of the first line
  let first: number;
  switch (style.labelPosition) {
    case 'top': first = inner.top - box.y >= block ? box.y + (inner.top - box.y - block) / 2 + lh / 2 : inner.top + lh / 2; break;
    case 'bottom': { const below = box.y + box.height - inner.bottom; first = (below >= block ? inner.bottom + (below - block) / 2 : inner.bottom - block) + lh / 2; break; }
    case 'above': first = box.y - gap - block + lh / 2; break;
    case 'below': first = box.y + box.height + gap + lh / 2; break;
    default: first = (inner.top + inner.bottom) / 2 - block / 2 + lh / 2;
  }
  return (
    <text className={'ff-label' + (outside ? ' outside' : '')} textAnchor={across.anchor} {...textLook(style, muted ? 'var(--muted)' : undefined)}
      data-text="label" data-text-lines data-text-wrap={width} data-text-line={lh} data-text-grows={GROWS[style.labelPosition as string] ?? 'both'}>
      {lines.map((l, i) => <tspan key={i} x={across.x} y={first + i * lh}>{l || '\u00a0'}</tspan>)}
    </text>
  );
}

/** Which way a label's block grows as lines are added, by where its style puts it. */
const GROWS: Record<string, string> = { top: 'down', below: 'down', bottom: 'up', above: 'up' };

const SIDES: [Surface, number, number][] = [['top', 0.5, 0], ['right', 1, 0.5], ['bottom', 0.5, 1], ['left', 0, 0.5]];
/**
 * The dots a line is drawn from: the middle of each side, on the shape under the pointer and the selected one.
 * Drawn above everything, so a line already attached to a side never hides its dot.
 */
/** A finger is wider than a pointer: under one, the dots are bigger and further from the shape's resize handles. */
const FINGER = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const DOT = FINGER ? { out: 24, r: 7 } : { out: 14, r: 5 };
/** `below`: how far something hangs below the box; the bottom dot is clear of that too. */
export function Ports({ id, box, below = 0, k, sides }: { id: string; box: Box; below?: number; k: number; sides?: Surface[] }) {
  // a little outside each side, so they never sit on a resize handle; the line still starts on the side itself
  const out = DOT.out / k;
  return <g className="ff-ports">{SIDES.filter(([side]) => !sides || sides.includes(side)).map(([side, fx, fy]) => <circle key={side} className="ff-port" data-port={`${id}:${side}`}
    cx={box.x + box.width * fx + (fx === 0 ? -out : fx === 1 ? out : 0)} cy={box.y + box.height * fy + (fy === 0 ? -out : fy === 1 ? below + out : 0)} r={DOT.r / k} />)}</g>;
}

/** The eight handles a selected shape is resized by. Their names are compass points: nw is the top-left corner. */
export const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
export type Handle = typeof HANDLES[number];
/**
 * What a selected shape is resized by. One grip shows, a disc at the bottom-right corner; the other edges and corners
 * are still there to drag, unseen. `only` "width": a shape whose height is not the user's to set has its two sides,
 * and its grip pulls the right one.
 */
export function ResizeHandles({ box, k, only = 'both' }: { box: Box; k: number; only?: 'both' | 'width' }) {
  const size = 8 / k, r = (FINGER ? 13 : 9) / k, grip: Handle = only === 'both' ? 'se' : 'e';
  const gx = box.x + box.width, gy = box.y + box.height, u = r / 6;   // the arrow is drawn in a 12-unit square
  return (
    <g className="ff-resize">
      {HANDLES.filter(h => h !== grip && (only === 'both' || h === 'w')).map(h => {
        const x = box.x + box.width * (h.includes('w') ? 0 : h.includes('e') ? 1 : 0.5), y = box.y + box.height * (h.includes('n') ? 0 : h.includes('s') ? 1 : 0.5);
        return <rect key={h} data-resize={h} className={'h-' + h} x={x - size / 2} y={y - size / 2} width={size} height={size} />;
      })}
      <g data-resize={grip} className={'ff-grip h-' + grip} style={{ '--grip-r-on': `${r * 1.2}px` } as React.CSSProperties}>
        <circle cx={gx} cy={gy} r={r} />
        <path transform={`translate(${gx - r} ${gy - r}) scale(${u})`} d={grip === 'se' ? 'M4.2 4.2 7.8 7.8M5.4 7.8h2.4V5.4M6.6 4.2H4.2v2.4' : 'M3 6h6M4.6 4.2 3 6l1.6 1.8M7.4 4.2 9 6 7.4 7.8'} />
      </g>
    </g>
  );
}

/** A line through the points it is drawn through: straight, curved or in elbow runs, with a mark at each end and its label halfway along. */
export const LineView = memo(function LineView({ line, points, style, on, sides }: { line: ConnectorShape; points: Point[]; style: Style; on: boolean; sides?: Sides }) {
  if (points.length < 2) return null;
  const width = lineWidth(style, true), paint = linePaint(style, true), last = points.length - 1;
  // a mark points along the line where it ends: toward the next point, or along a smooth line's sweep
  const run = runOf(style), aim = aims(points, run, sides);
  const start = endMark(style.startMarker, points[0], aim.start, width), end = endMark(style.endMarker, points[last], aim.end, width);
  // the line stops short of a filled or closed mark, so it doesn't show through it
  const pulled = (p: Point, toward: Point, back: number) => { const l = Math.hypot(p.x - toward.x, p.y - toward.y); return back && l > back ? { x: p.x + (toward.x - p.x) * back / l, y: p.y + (toward.y - p.y) * back / l } : p; };
  const drawn = points.map((p, i) => i === 0 && start ? pulled(p, aim.start, start.back) : i === last && end ? pulled(p, aim.end, end.back) : p);
  const d = routePath(drawn, run, sides);
  // a line with no label still has the place one would go, so it can be typed there
  const mid = labelSpot(points, run, style.labelPosition, labelSize(line.label ?? '', style), width, sides);
  return (
    <g className={'ff-line' + (on ? ' on' : '')} data-shape={line.id}>
      <path className="ff-hit" d={routePath(points, run, sides)} fill="none" />
      {isSketch(style)
        ? <>
            {sketchLine(d, seedOf(line.id), { stroke: paint, strokeWidth: width, dash: lineDash(style, width) }).map((p, i) => <path key={i} className="ff-stroke ff-sketch" d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill="none" />)}
            {[start && ['start', start], end && ['end', end]].map(m => m && <g key={m[0] as string} className="ff-mark" data-mark={`${m[0]}:${line.id}`}>
              {sketch((m[1] as { d: string }).d, seedOf(line.id + m[0]), { stroke: paint, strokeWidth: width, fill: (m[1] as { filled: boolean }).filled ? paint : 'none', fillStyle: 'solid' })
                .map((p, i) => <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill} />)}</g>)}
          </>
        : <>
            <path className="ff-stroke" d={d} fill="none" stroke={paint} strokeWidth={width} strokeDasharray={lineDash(style, width)} />
            {[start && ['start', start], end && ['end', end]].map(m => m && <path key={m[0] as string} className="ff-mark" data-mark={`${m[0]}:${line.id}`} d={(m[1] as { d: string }).d}
              fill={(m[1] as { filled: boolean }).filled ? paint : 'var(--bg)'} stroke={paint} strokeWidth={width} strokeLinejoin="round" />)}
          </>}
      <LineLabel text={line.label ?? ''} at={mid} style={style} />
      {line.startLabel && <EndLabel text={line.startLabel} which="start" spot={endLabelSpot(points[0], aim.start, markLength(style.startMarker, width))} />}
      {line.endLabel && <EndLabel text={line.endLabel} which="end" spot={endLabelSpot(points[last], aim.end, markLength(style.endMarker, width))} />}
    </g>
  );
});

/** The text at one end of a line: a relation's "1" or "0..*". */
function EndLabel({ text, which, spot }: { text: string; which: 'start' | 'end'; spot: { x: number; y: number; anchor: 'start' | 'end' } }) {
  return <text className="ff-end-label" data-end-label={which} x={spot.x} y={spot.y} textAnchor={spot.anchor}>{text}</text>;
}

/** A line's label, centred on its spot (on the line, or beside it), one tspan per line. */
function LineLabel({ text, at, style }: { text: string; at: Point; style: Style }) {
  const lines = text.split('\n'), lh = lineHeightOf(style), first = at.y - (lines.length - 1) * lh / 2;
  return <text className="ff-line-label" data-text="label" data-text-lines data-text-line={lh} data-text-grows="both" {...textLook(style)}>{lines.map((l, i) => <tspan key={i} x={at.x} y={first + i * lh}>{l || '\u00a0'}</tspan>)}</text>;
}

/** On a selected line: a handle at each end, at each bend, and halfway along each straight piece to add a bend. */
/** A selected line's handles: one at each end and each bend, and one on each stretch between them (at `adds`) to add a bend there. */
export function LineHandles({ points, adds, k }: { points: Point[]; adds: Point[]; k: number }) {
  const r = 5 / k, last = points.length - 1;
  return (
    <g className="ff-handles">
      {adds.map((p, i) => <circle key={'add' + i} className="ff-add-bend" data-bend-add={i} cx={p.x} cy={p.y} r={r * 0.8} />)}
      {points.slice(1, last).map((p, i) => <circle key={'bend' + i} className="ff-bend" data-bend={i} cx={p.x} cy={p.y} r={r} />)}
      <circle className="ff-end" data-end="start" cx={points[0].x} cy={points[0].y} r={r} />
      <circle className="ff-end" data-end="end" cx={points[last].x} cy={points[last].y} r={r} />
    </g>
  );
}

export const FreeMarkers = () => (
  <marker id="ffArrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
    <path d="M0 0L10 5L0 10z" className="ff-arrowhead" />
  </marker>
);
