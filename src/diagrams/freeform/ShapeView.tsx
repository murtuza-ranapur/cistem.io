/**
 * The default renderer: draws any shape from its kind's outline and its label. No kind of shape has drawing
 * code of its own here; a rectangle and a cylinder go through the same few lines.
 */
import { memo } from 'react';
import type { Box, ConnectorShape, Point, Shape, ShapeDefinition, Surface } from '../../core/model';
import { midpoint } from './model';
import { measure, outlinePathData } from '../../core/outline';

/** A shape, drawn in its drawn box (which can be bigger than the size the user chose). */
export const ShapeView = memo(function ShapeView({ shape, definition, box, on, target }: { shape: Shape; definition: ShapeDefinition | undefined; box: Box; on: boolean; target?: boolean }) {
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
  const area = definition.contentArea;
  const left = box.x + measure(area.left, box.width, drawn, definition), right = box.x + measure(area.right, box.width, drawn, definition);
  const top = box.y + measure(area.top, box.height, drawn, definition), bottom = box.y + measure(area.bottom, box.height, drawn, definition);
  return (
    <g className={cls} data-shape={shape.id}>
      <path className="ff-body" d={outlinePathData(drawn, definition)} />
      {shape.label && (definition.canContain
        // a container's label is its title, in the strip its content area leaves at the top
        ? <text className="ff-label title" x={left} y={box.y + (top - box.y) / 2 + 1}>{shape.label}</text>
        : <text className="ff-label" x={(left + right) / 2} y={(top + bottom) / 2}>{shape.label}</text>)}
    </g>
  );
});

const SIDES: [Surface, number, number][] = [['top', 0.5, 0], ['right', 1, 0.5], ['bottom', 0.5, 1], ['left', 0, 0.5]];
/**
 * The dots a line is drawn from: the middle of each side, on the shape under the pointer and the selected one.
 * Drawn above everything, so a line already attached to a side never hides its dot.
 */
export function Ports({ id, box, k }: { id: string; box: Box; k: number }) {
  // a little outside each side, so they never sit on a resize handle; the line still starts on the side itself
  const out = 14 / k;
  return <g className="ff-ports">{SIDES.map(([side, fx, fy]) => <circle key={side} className="ff-port" data-port={`${id}:${side}`}
    cx={box.x + box.width * fx + (fx === 0 ? -out : fx === 1 ? out : 0)} cy={box.y + box.height * fy + (fy === 0 ? -out : fy === 1 ? out : 0)} r={5 / k} />)}</g>;
}

/** The eight handles a selected shape is resized by. Their names are compass points: nw is the top-left corner. */
export const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
export type Handle = typeof HANDLES[number];
export function ResizeHandles({ box, k }: { box: Box; k: number }) {
  const size = 8 / k;
  return (
    <g className="ff-resize">
      {HANDLES.map(h => {
        const x = box.x + box.width * (h.includes('w') ? 0 : h.includes('e') ? 1 : 0.5), y = box.y + box.height * (h.includes('n') ? 0 : h.includes('s') ? 1 : 0.5);
        return <rect key={h} data-resize={h} className={'h-' + h} x={x - size / 2} y={y - size / 2} width={size} height={size} />;
      })}
    </g>
  );
}

/** A line: straight from point to point (start, bends, end), with its label halfway along. */
export const LineView = memo(function LineView({ line, points, on }: { line: ConnectorShape; points: Point[]; on: boolean }) {
  if (points.length < 2) return null;
  const d = points.map(p => `${p.x},${p.y}`).join(' '), mid = midpoint(points);
  return (
    <g className={'ff-line' + (on ? ' on' : '')} data-shape={line.id}>
      <polyline className="ff-hit" points={d} />
      <polyline className="ff-stroke" points={d} markerEnd="url(#ffArrow)" />
      {line.label && <text className="ff-line-label" x={mid.x} y={mid.y}>{line.label}</text>}
    </g>
  );
});

/** On a selected line: a handle at each end, at each bend, and halfway along each straight piece to add a bend. */
export function LineHandles({ points, k }: { points: Point[]; k: number }) {
  const r = 5 / k, last = points.length - 1;
  return (
    <g className="ff-handles">
      {points.slice(1).map((p, i) => <circle key={'add' + i} className="ff-add-bend" data-bend-add={i} cx={(points[i].x + p.x) / 2} cy={(points[i].y + p.y) / 2} r={r * 0.8} />)}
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
