/**
 * Finding a line's way: a route of level and upright runs from one end to the other that keeps clear of the
 * shapes in between, with as little length and as few turns as it can.
 *
 * It is a search (A*) over a small grid. A best route only ever turns beside a shape or in line with one of
 * its own ends, so the grid is the crossings of those lines and nothing else. Because a turn costs something,
 * the cheapest way to reach a point depends on which way the line arrives: so a step of the search is a
 * point and a direction, not a point alone.
 *
 * Only the shapes near the line are looked at (see `shapesNear`), so the search itself is no bigger on a
 * canvas of three thousand shapes than on one of thirty.
 *
 * Nothing here knows about canvases or kinds of shape: it takes boxes and gives back points.
 */
import type { Box, Point, Surface } from './model';

/** One end of a line: where it is, and the side of its shape it leaves by (so it sets off square to that side). */
/**
 * One end of a line: where it is, the side of its shape it leaves by (so it sets off square to that side), and
 * how far it must run straight before it may turn (an arrowhead needs room, or it sits on the corner). The
 * run is at least the clearance.
 */
export interface RouteEnd { at: Point; side?: Surface; lead?: number }

/** How far a line keeps from shapes, and what a turn costs (in the same units as length). */
export interface Routing { clearance: number; turn: number }
export const ROUTING: Routing = { clearance: 12, turn: 24 };

interface Rect { x0: number; y0: number; x1: number; y1: number }

const RIGHT = 0, LEFT = 1, DOWN = 2, UP = 3, ANY = 4;                      // a direction's opposite is `direction ^ 1`
const STEP: Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
const HEADING: Record<Surface, number> = { right: RIGHT, left: LEFT, bottom: DOWN, top: UP };

const grown = (b: Box, by: number): Rect => ({ x0: b.x - by, y0: b.y - by, x1: b.x + b.width + by, y1: b.y + b.height + by });
const around = (a: Point, b: Point, by: number): Rect => ({ x0: Math.min(a.x, b.x) - by, y0: Math.min(a.y, b.y) - by, x1: Math.max(a.x, b.x) + by, y1: Math.max(a.y, b.y) + by });
const within = (p: Point, r: Rect) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1;
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const apart = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Where the search starts for an end: a little way out from its side, or the end itself if it has no side. */
const setOff = (end: RouteEnd, by: number): Point =>
  end.side ? { x: end.at.x + STEP[HEADING[end.side]].x * by, y: end.at.y + STEP[HEADING[end.side]].y * by } : end.at;

/**
 * The shapes a line from `a` to `b` has to think about, and the area they take up.
 *
 * Start with the box round the two ends. Any shape reaching into it could be in the way, and going round that
 * shape may mean leaving the box: so the area grows to hold the whole shape (and its clearance), which may
 * bring in another shape, and so on until nothing new is reached.
 *
 * That is enough to find the best route, not just a good one. No shape left out reaches into the area, so
 * its edge is free all the way round; any route that strays outside can be pulled back onto that edge, and
 * comes out no longer and with no more turns.
 */
export function shapesNear(a: Point, b: Point, shapes: readonly Box[], clearance: number): { area: Box; near: Box[] } {
  let area = around(a, b, clearance);
  const near: Box[] = [], taken = new Set<Box>();
  for (let found = true; found;) {
    found = false;
    for (const shape of shapes) {
      if (taken.has(shape)) continue;
      const r = grown(shape, clearance);
      if (!overlap(area, r)) continue;
      taken.add(shape); near.push(shape); found = true;
      area = { x0: Math.min(area.x0, r.x0), y0: Math.min(area.y0, r.y0), x1: Math.max(area.x1, r.x1), y1: Math.max(area.y1, r.y1) };
    }
  }
  return { area: { x: area.x0, y: area.y0, width: area.x1 - area.x0, height: area.y1 - area.y0 }, near };
}

/**
 * What the line must stay out of: each shape with its clearance. A shape so close to an end that the end is
 * inside its clearance keeps only itself; a shape an end is inside can't be avoided, and is left out.
 */
function keepOut(shapes: readonly Box[], a: Point, b: Point, clearance: number): Rect[] {
  const out: Rect[] = [];
  for (const shape of shapes) {
    let r = grown(shape, clearance);
    if (within(a, r) || within(b, r)) { r = grown(shape, 0); if (within(a, r) || within(b, r)) continue; }
    out.push(r);
  }
  return out;
}

/** The cheapest route from `a` to `b` inside `area`, keeping out of `blocks`; or nothing, if there is no way. */
function search(a: Point, leaving: number, b: Point, arriving: number, blocks: Rect[], area: Rect, turn: number): { points: Point[]; cost: number } | null {
  const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
  const lines = (values: number[], lo: number, hi: number) => [...new Set(values)].filter(v => v >= lo && v <= hi).sort((m, n) => m - n);
  const xs = lines([area.x0, area.x1, a.x, b.x, midX, ...blocks.flatMap(r => [r.x0, r.x1])], area.x0, area.x1);
  const ys = lines([area.y0, area.y1, a.y, b.y, midY, ...blocks.flatMap(r => [r.y0, r.y1])], area.y0, area.y1);
  const nx = xs.length, ny = ys.length;

  // Which moves are shut, marked once: `level[i * ny + j]` is the move from column i to i + 1 along row j, and
  // `upright[i * ny + j]` the move from row j to j + 1 down column i. Every block's edge is a grid line, so a
  // move is either wholly inside a block or wholly outside it.
  const level = new Uint8Array(nx * ny), upright = new Uint8Array(nx * ny);
  for (const r of blocks) {
    let i0 = 0, j0 = 0;
    while (i0 < nx && xs[i0] < r.x0) i0++;
    while (j0 < ny && ys[j0] < r.y0) j0++;
    for (let i = i0; i < nx && xs[i] < r.x1; i++) {
      for (let j = j0; j < ny && ys[j] < r.y1; j++) {
        if (ys[j] > r.y0 && i + 1 < nx) level[i * ny + j] = 1;
        if (xs[i] > r.x0 && j + 1 < ny) upright[i * ny + j] = 1;
      }
    }
  }

  // a state is a grid point and the direction the line arrived in
  const state = (i: number, j: number, d: number) => (i * ny + j) * 5 + d;
  const cost = new Float64Array(nx * ny * 5).fill(Infinity), from = new Int32Array(nx * ny * 5).fill(-1);
  const settled = new Uint8Array(nx * ny * 5);

  // the open list: cheapest first, by cost so far plus the distance still to go
  const open: [number, number][] = [];
  const push = (f: number, s: number) => {
    open.push([f, s]);
    for (let k = open.length - 1; k > 0;) { const up = (k - 1) >> 1; if (open[up][0] <= open[k][0]) break; [open[up], open[k]] = [open[k], open[up]]; k = up; }
  };
  const pop = () => {
    const top = open[0], last = open.pop()!;
    if (open.length) {
      open[0] = last;
      for (let k = 0; ;) {
        const l = 2 * k + 1, r = l + 1; let m = k;
        if (l < open.length && open[l][0] < open[m][0]) m = l;
        if (r < open.length && open[r][0] < open[m][0]) m = r;
        if (m === k) break;
        [open[m], open[k]] = [open[k], open[m]]; k = m;
      }
    }
    return top;
  };

  const start = state(xs.indexOf(a.x), ys.indexOf(a.y), leaving), goalI = xs.indexOf(b.x), goalJ = ys.indexOf(b.y);
  cost[start] = 0; push(apart(a, b), start);
  let best = -1, bestCost = Infinity;
  while (open.length) {
    const [f, here] = pop();
    if (f >= bestCost) break;                                   // nothing left can beat the route already found
    if (settled[here]) continue;
    settled[here] = 1;
    const d = here % 5, node = (here - d) / 5, i = Math.floor(node / ny), j = node % ny, g = cost[here];
    if (i === goalI && j === goalJ) {                           // arriving the wrong way round costs one more turn
      const total = g + (arriving === ANY || d === ANY || d === arriving ? 0 : turn);
      if (total < bestCost) { bestCost = total; best = here; }
      continue;
    }
    for (let nd = 0; nd < 4; nd++) {
      if (d !== ANY && nd === (d ^ 1)) continue;                // a line never doubles back on itself
      const ni = i + STEP[nd].x, nj = j + STEP[nd].y;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      const next = state(ni, nj, nd);
      if (settled[next] || (nd < 2 ? level[Math.min(i, ni) * ny + j] : upright[i * ny + Math.min(j, nj)])) continue;
      // among routes that cost the same, one that turns halfway between its ends is chosen: lines to a row of shapes then share a trunk
      const turning = d === ANY || d === nd ? 0 : turn - (xs[i] === midX || ys[j] === midY ? 0.001 : 0);
      const ng = g + Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j]) + turning;
      if (ng < cost[next]) { cost[next] = ng; from[next] = here; push(ng + Math.abs(b.x - xs[ni]) + Math.abs(b.y - ys[nj]), next); }
    }
  }
  if (best < 0) return null;
  const points: Point[] = [];
  for (let s = best; s >= 0; s = from[s]) { const node = Math.floor(s / 5); points.push({ x: xs[Math.floor(node / ny)], y: ys[node % ny] }); }
  return { points: points.reverse(), cost: bestCost };
}

/** The same line with only its ends and corners: no point twice running, none in the middle of a straight run. */
export function corners(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) { const last = out[out.length - 1]; if (!last || last.x !== p.x || last.y !== p.y) out.push(p); }
  for (let k = out.length - 2; k > 0; k--) {
    const a = out[k - 1], p = out[k], b = out[k + 1];
    if ((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y)) out.splice(k, 1);
  }
  return out;
}

/**
 * A line's route from one end to the other, in level and upright runs, clear of `shapes` (which should include
 * the shapes the line is attached to: it mustn't cut through those either). With no way through, it gives the
 * route it would take if nothing were in the way.
 *
 * Only the shapes near the line are searched (see `shapesNear`, which also says why that loses nothing).
 */
export function route(from: RouteEnd, to: RouteEnd, shapes: readonly Box[], routing: Routing = ROUTING): Point[] {
  return routed(from, to, shapes, routing).points;
}

/**
 * The route, and the area that was searched for it. While no shape moves into, out of or within that area,
 * and the ends stay put, the route is still right: so whoever draws lines can keep it until then.
 */
export function routed(from: RouteEnd, to: RouteEnd, shapes: readonly Box[], routing: Routing = ROUTING): { points: Point[]; area: Box } {
  const { clearance, turn } = routing;
  // each end runs straight for its lead (or the clearance); ends too close for both meet in the middle
  const room = apart(from.at, to.at), wantA = Math.max(clearance, from.lead ?? 0), wantB = Math.max(clearance, to.lead ?? 0);
  const scale = Math.min(1, room / Math.max(wantA + wantB, 1));
  const a = setOff(from, wantA * scale), b = setOff(to, wantB * scale);
  const leaving = from.side ? HEADING[from.side] : ANY, arriving = to.side ? HEADING[to.side] ^ 1 : ANY;
  const whole = (path: Point[]) => corners([from.at, ...path, to.at]);

  const { area, near } = shapesNear(a, b, shapes, clearance);
  const found = search(a, leaving, b, arriving, keepOut(near, a, b, clearance), grown(area, 0), turn)
    ?? search(a, leaving, b, arriving, [], around(a, b, clearance), turn)!;
  return { points: whole(found.points), area };
}

/** How many times a line changes direction. */
export function turns(points: Point[]): number {
  let n = 0;
  for (let k = 1; k < points.length - 1; k++) if ((points[k - 1].x === points[k].x) !== (points[k].x === points[k + 1].x)) n++;
  return n;
}
