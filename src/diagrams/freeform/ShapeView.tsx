/**
 * The default renderer: draws any shape from its kind's outline and its label. No kind of shape has drawing
 * code of its own here; a rectangle and a cylinder go through the same few lines.
 */
import { memo } from 'react';
import type { Box, ConnectorShape, Point, Shape, ShapeDefinition } from '../../core/model';
import { measure, outlinePathData } from '../../core/outline';

/** A shape, drawn in its drawn box (which can be bigger than the size the user chose). */
export const ShapeView = memo(function ShapeView({ shape, definition, box, on }: { shape: Shape; definition: ShapeDefinition | undefined; box: Box; on: boolean }) {
  const drawn: Shape = { ...shape, location: { x: box.x, y: box.y }, size: { width: box.width, height: box.height } };
  const cls = 'ff-shape' + (on ? ' on' : '') + (definition?.canContain ? ' holds' : '');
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

/** A line: straight from point to point for now (start, bends, end). */
export const LineView = memo(function LineView({ line, points, on }: { line: ConnectorShape; points: Point[]; on: boolean }) {
  if (points.length < 2) return null;
  const d = points.map(p => `${p.x},${p.y}`).join(' ');
  return (
    <g className={'ff-line' + (on ? ' on' : '')} data-shape={line.id}>
      <polyline className="ff-hit" points={d} />
      <polyline className="ff-stroke" points={d} markerEnd="url(#ffArrow)" />
    </g>
  );
});

export const FreeMarkers = () => (
  <marker id="ffArrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
    <path d="M0 0L10 5L0 10z" className="ff-arrowhead" />
  </marker>
);
