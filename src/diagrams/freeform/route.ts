/**
 * How a line runs through its points: straight from point to point, one smooth curve through all of them
 * (Catmull-Rom, as cubic Béziers), or an elbow line's level and upright runs with their corners rounded.
 * The path is plain SVG path data, so the sketch look draws any of them by hand too.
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

/** How a line runs: the value of its `route` style. */
export type Run = 'straight' | 'curved' | 'elbow';
export const runOf = (style: { route?: unknown }): Run => style.route === 'curved' || style.route === 'elbow' ? style.route : 'straight';

/** How far a corner is rounded. */
export const CORNER = 6;
/** Straight runs with each corner rounded off (by less where a run is short). */
function rounded(points: Point[]): string {
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], p = points[i], b = points[i + 1], la = Math.hypot(p.x - a.x, p.y - a.y), lb = Math.hypot(b.x - p.x, b.y - p.y), r = Math.min(CORNER, la / 2, lb / 2);
    d += r > 0 ? ` L ${p.x - (p.x - a.x) / la * r} ${p.y - (p.y - a.y) / la * r} Q ${p.x} ${p.y} ${p.x + (b.x - p.x) / lb * r} ${p.y + (b.y - p.y) / lb * r}` : ` L ${p.x} ${p.y}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${last.x} ${last.y}`;
}

/** SVG path data for a line through `points`. */
export function routePath(points: Point[], run: Run): string {
  if (!points.length) return '';
  const [first] = points, curved = run === 'curved';
  if (run === 'elbow' && points.length > 2) return rounded(points);
  if (!curved || points.length < 3) return `M ${first.x} ${first.y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ');
  return `M ${first.x} ${first.y} ` + cubics(points).map(([, c1, c2, b]) => `C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`).join(' ');
}

const STEPS = 16;
/** The points a line actually passes through: its own, or the curve's, closely enough to measure along. */
export function routePoints(points: Point[], run: Run): Point[] {
  if (run !== 'curved' || points.length < 3) return points;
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
export const routeMiddle = (points: Point[], run: Run): Point => midpoint(routePoints(points, run));

/** Halfway along the line, as drawn, and which way the line runs there (a unit vector). */
function halfway(points: Point[], how: Run): { at: Point; along: Point } {
  const run = routePoints(points, how);
  const lengths = run.slice(1).map((p, i) => Math.hypot(p.x - run[i].x, p.y - run[i].y));
  let left = lengths.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < lengths.length; i++) {
    if ((left <= lengths[i] || i === lengths.length - 1) && lengths[i]) {
      const a = run[i], b = run[i + 1], t = Math.min(1, left / lengths[i]);
      return { at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, along: { x: (b.x - a.x) / lengths[i], y: (b.y - a.y) / lengths[i] } };
    }
    left -= lengths[i];
  }
  return { at: run[0] ?? { x: 0, y: 0 }, along: { x: 1, y: 0 } };
}

const GAP = 6;
/**
 * Where a line's label goes: on the line halfway along (middle), or just clear of it, above or below. "Above"
 * is the side facing up, or facing left on an upright line. The label moves out by as much of its box as faces
 * the line, so it clears a flat line by half its height and an upright one by half its width.
 */
export function labelSpot(points: Point[], run: Run, place: unknown, label: { width: number; height: number }, lineWidth: number): Point {
  const { at, along } = halfway(points, run);
  if (place !== 'above' && place !== 'below') return at;
  let n = { x: along.y, y: -along.x };                                     // one side of the line
  if (n.y > 1e-6 || (Math.abs(n.y) <= 1e-6 && n.x > 0)) n = { x: -n.x, y: -n.y };   // now the side facing up (or left)
  if (place === 'below') n = { x: -n.x, y: -n.y };
  const out = Math.abs(n.x) * label.width / 2 + Math.abs(n.y) * label.height / 2 + lineWidth / 2 + GAP;
  return { x: at.x + n.x * out, y: at.y + n.y * out };
}
