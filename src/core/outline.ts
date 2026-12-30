/**
 * Outlines: turning a kind's Path into the actual line around one shape.
 *
 * A Path is written once per kind, in Measures. Here it is worked out for a particular shape: its place, its
 * size and its properties. The result is plain numbers on the canvas, and can be written as SVG path data.
 */
import type { Measure, Path, PathStep, Point, Shape, ShapeDefinition, Size } from './model';
import { propertyValue } from './properties';

/** One step with its Measures worked out. Radii for an arc, control points for a curve. */
export interface DrawnStep {
  kind: PathStep['kind'];
  to: Point;
  controls?: [Point, Point];
  radii?: Size;
  clockwise?: boolean;
}

/** A Measure along one axis of a shape, as a distance from the shape's own corner. */
export function measure(m: Measure, extent: number, shape: Shape, definition?: ShapeDefinition): number {
  if (m.offsetFrom === undefined) return m.fraction * extent + m.offset;
  const value = OWN_LENGTHS[m.offsetFrom]?.(shape.size) ?? propertyValue(shape, definition, m.offsetFrom);
  return m.fraction * extent + m.offset + (m.offsetTimes ?? 1) * (typeof value === 'number' ? value : 0);
}

/**
 * Lengths every shape has, which a Measure can name the way it names a number property. "short" is the shorter
 * of the shape's two sides: half of it is the radius of the biggest circle that fits, so a circle stays round
 * and a pill's ends stay half circles however the box is stretched.
 */
const OWN_LENGTHS: Record<string, (size: Size) => number> = {
  short: size => Math.min(size.width, size.height),
};

/** The outline of one shape, on the canvas. */
export function drawnOutline(shape: Shape, definition: ShapeDefinition): DrawnStep[] {
  const { x: left, y: top } = shape.location, { width, height } = shape.size;
  const across = (m: Measure) => measure(m, width, shape, definition), down = (m: Measure) => measure(m, height, shape, definition);
  return definition.outline.steps.map((step): DrawnStep => {
    const to = { x: left + across(step.x), y: top + down(step.y) }, c = step.controls;
    if (step.kind === 'curve') return { kind: 'curve', to, controls: [{ x: left + across(c[0]), y: top + down(c[1]) }, { x: left + across(c[2]), y: top + down(c[3]) }] };
    if (step.kind === 'arc') return { kind: 'arc', to, radii: { width: across(c[0]), height: down(c[1]) }, clockwise: step.clockwise ?? true };
    return { kind: step.kind, to };
  });
}

const n = (value: number) => String(Math.round(value * 1000) / 1000);

/** The outline as SVG path data ("M 0 0 L 120 0 …"), which a browser can draw as it is. */
export function outlinePathData(shape: Shape, definition: ShapeDefinition): string {
  return drawnOutline(shape, definition).map(s => {
    switch (s.kind) {
      case 'move': return `M ${n(s.to.x)} ${n(s.to.y)}`;
      case 'line': return `L ${n(s.to.x)} ${n(s.to.y)}`;
      case 'curve': return `C ${n(s.controls![0].x)} ${n(s.controls![0].y)} ${n(s.controls![1].x)} ${n(s.controls![1].y)} ${n(s.to.x)} ${n(s.to.y)}`;
      // rx ry, no tilt, the short way round (0), then which side: 1 is clockwise on a screen, where y runs down
      case 'arc': return `A ${n(s.radii!.width)} ${n(s.radii!.height)} 0 0 ${s.clockwise ? 1 : 0} ${n(s.to.x)} ${n(s.to.y)}`;
      case 'close': return 'Z';
    }
  }).join(' ');
}

/** The outline's pieces as SVG path data, each saying whether it is a shaded face. The first piece is the silhouette. */
export function outlinePieces(shape: Shape, definition: ShapeDefinition): { d: string; shade: boolean }[] {
  const steps = definition.outline.steps, d = outlinePathData(shape, definition), parts = d.split(/(?=M )/);
  const moves = steps.filter(s => s.kind === 'move');
  return parts.map((part, i) => ({ d: part.trim(), shade: moves[i]?.shade === true }));
}

/** What is wrong with an outline, as sentences. An empty outline is fine: the kind is drawn some other way. */
export function brokenOutline(outline: Path): string[] {
  const broken: string[] = [];
  outline.steps.forEach((step, i) => {
    const nth = `step ${i + 1} (${step.kind})`;
    if (i === 0 && step.kind !== 'move') broken.push('an outline starts with a move');
    if (step.kind === 'curve' && step.controls.length !== 4) broken.push(`${nth} needs two control points`);
    if (step.kind === 'arc' && step.controls.length !== 2) broken.push(`${nth} needs two radii`);
    if (step.kind === 'arc' && step.clockwise === undefined) broken.push(`${nth} must say whether it goes clockwise`);
    if ((step.kind === 'move' || step.kind === 'line' || step.kind === 'close') && step.controls.length) broken.push(`${nth} takes no controls`);
  });
  return broken;
}
