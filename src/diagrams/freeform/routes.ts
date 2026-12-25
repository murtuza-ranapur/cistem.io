/**
 * Elbow lines' routes, kept until something near them moves.
 *
 * A route depends on the line's own ends and bends, and on the shapes in the area that was searched for it.
 * So when a diagram changes, the shapes whose boxes changed are compared with each kept route's area: a
 * route is worked out again only if one of them is in that area now, or was before (a line that went round
 * a shape straightens when the shape leaves). Every other line keeps the route it had.
 *
 * Bends placed by hand are kept: the line finds its way from each one to the next.
 */
import { isLine, type Box, type ConnectorShape, type Point } from '../../core/model';
import { ROUTING, corners, routed, type RouteEnd } from '../../core/routing';
import type { FreeDoc } from '../../domain/freeform';
import { boxesOf, definitionOf, endsOf, midpoint, pointsOf, styleOf, arrangedNow, withHanging } from './model';
import { lineWidth, markLength } from './look';
import { CORNER, runOf, type Run, type Sides } from './route';

interface Kept { key: string; areas: Box[]; points: Point[]; legs: Point[][] }
interface Known { boxes: Map<string, Box> | null; shapes: Map<string, Box>; inTheWay: Box[]; routes: Map<string, Kept> }
const known = new Map<string, Known>();

/** Does a shape (with its clearance) reach into an area? */
const reaches = (s: Box, a: Box) => s.x - ROUTING.clearance < a.x + a.width && s.x + s.width + ROUTING.clearance > a.x && s.y - ROUTING.clearance < a.y + a.height && s.y + s.height + ROUTING.clearance > a.y;

/** What is known about a diagram's routes, brought up to date with where its shapes are now. */
function upToDate(doc: FreeDoc, boxes: Map<string, Box>): Known {
  let k = known.get(doc.id);
  if (!k) { if (known.size > 30) known.clear(); known.set(doc.id, k = { boxes: null, shapes: new Map(), inTheWay: [], routes: new Map() }); }
  if (k.boxes === boxes) return k;
  // what a line must go round: every shape that isn't a line, or a frame (lines cross a frame's edge freely)
  const shapes = new Map<string, Box>(), moved: Box[] = [];
  for (const s of doc.shapes) {
    if (isLine(s) || definitionOf(s)?.canContain) continue;
    const box = boxes.get(s.id); if (!box) continue;
    shapes.set(s.id, box);
    const was = k.shapes.get(s.id);
    if (was !== box && !(was && was.x === box.x && was.y === box.y && was.width === box.width && was.height === box.height)) { if (was) moved.push(was); moved.push(box); }
  }
  for (const [id, was] of k.shapes) if (!shapes.has(id)) moved.push(was);
  if (moved.length) for (const [id, route] of k.routes) if (moved.some(m => route.areas.some(a => reaches(m, a)))) k.routes.delete(id);
  if (k.routes.size > 20000) k.routes.clear();
  k.boxes = boxes; k.shapes = shapes; k.inTheWay = [...shapes.values()];
  return k;
}

function elbow(doc: FreeDoc, line: ConnectorShape, boxes: Map<string, Box>): Kept {
  const k = upToDate(doc, withHanging(doc, boxes)), through = pointsOf(doc, line, boxes), last = through.length - 1;
  const sides = endsOf(doc, line, boxes);                                // a floating end's side is worked out, not stored
  // an end with a mark runs straight past it and the rounded corner, so the mark never sits on the bend
  const style = styleOf(doc, line), width = lineWidth(style, true);
  const lead = (mark: unknown) => { const l = markLength(mark, width); return l ? l + CORNER + 6 : undefined; };
  const leads = { start: lead(style.startMarker), end: lead(style.endMarker) };
  const key = through.map(p => `${p.x},${p.y}`).join(' ') + `|${sides.start?.side ?? ''}|${sides.end?.side ?? ''}|${leads.start ?? ''}|${leads.end ?? ''}`;
  const kept = k.routes.get(line.id);
  if (kept && kept.key === key) return kept;
  // each end leaves square to the side it is attached to; a bend, or a free end, sets off whichever way is best
  const ends: RouteEnd[] = through.map((at, i) => i === 0 ? { at, side: sides.start?.side, lead: leads.start } : i === last ? { at, side: sides.end?.side, lead: leads.end } : { at });
  const legs: Point[][] = [], areas: Box[] = [];
  for (let i = 0; i < last; i++) { const r = routed(ends[i], ends[i + 1], k.inTheWay); legs.push(r.points); areas.push(r.area); }
  const made = { key, areas, legs, points: last < 1 ? through : corners(legs.flat()) };
  k.routes.set(line.id, made);
  return made;
}

/**
 * A line as it is drawn: the points it passes through, how it runs between them, and where the handle for
 * adding a bend goes on each stretch (between the start, the bends and the end).
 */
export function drawnLine(doc: FreeDoc, line: ConnectorShape, boxes = boxesOf(doc)): { points: Point[]; run: Run; adds: Point[]; sides?: Sides } {
  // a line its kind places (a message in a sequence) runs through the points the kind gives, straight between them
  const placed = arrangedNow(doc)?.lines.get(line.id);
  if (placed) return { points: placed, run: 'straight', adds: [] };
  const run = runOf(styleOf(doc, line));
  if (run === 'elbow') { const e = elbow(doc, line, boxes); return { points: e.points, run, adds: e.legs.map(midpoint) }; }
  const points = pointsOf(doc, line, boxes);
  // a smooth line leaves and arrives square to the sides its ends are on
  if (run === 'smooth') { const e = endsOf(doc, line, boxes); return { points, run, sides: { start: e.start?.side, end: e.end?.side }, adds: points.slice(1).map((p, i) => ({ x: (points[i].x + p.x) / 2, y: (points[i].y + p.y) / 2 })) }; }
  return { points, run, adds: points.slice(1).map((p, i) => ({ x: (points[i].x + p.x) / 2, y: (points[i].y + p.y) / 2 })) };
}
