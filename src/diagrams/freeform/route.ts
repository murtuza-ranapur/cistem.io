/**
 * How a line runs through its points: straight from point to point, or one smooth curve through all of them
 * (Catmull-Rom, as cubic Béziers). The path is plain SVG path data, so the sketch look draws a curve by hand too.
 */
import type { Point } from '../../core/model';
import { midpoint } from './model';

type Cubic = [Point, Point, Point, Point];

/** The curve through `points`, one cubic per gap. At the ends it leaves straight toward its neighbour, so end marks point the same way. */
function cubics(points: Point[]): Cubic[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  return points.slice(1).map((b, i) => {
    const a = points[i], before = at(i - 1), after = at(i + 2);
    return [a, { x: a.x + (b.x - before.x) / 6, y: a.y + (b.y - before.y) / 6 }, { x: b.x - (after.x - a.x) / 6, y: b.y - (after.y - a.y) / 6 }, b];
  });
}

/** SVG path data for a line through `points`. */
export function routePath(points: Point[], curved: boolean): string {
  if (!points.length) return '';
  const [first] = points;
  if (!curved || points.length < 3) return `M ${first.x} ${first.y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ');
  return `M ${first.x} ${first.y} ` + cubics(points).map(([, c1, c2, b]) => `C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`).join(' ');
}

const STEPS = 16;
/** The points a line actually passes through: its own, or the curve's, closely enough to measure along. */
export function routePoints(points: Point[], curved: boolean): Point[] {
  if (!curved || points.length < 3) return points;
  const out: Point[] = [points[0]];
  for (const [a, c1, c2, b] of cubics(points)) {
    for (let s = 1; s <= STEPS; s++) {
      const t = s / STEPS, u = 1 - t;
      out.push({ x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x, y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y });
    }
  }
  return out;
}

/** Halfway along the line, as drawn: where its label goes. */
export const routeMiddle = (points: Point[], curved: boolean): Point => midpoint(routePoints(points, curved));
