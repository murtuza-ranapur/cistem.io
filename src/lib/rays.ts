/**
 * Where a ray first meets a run of straight stretches.
 *
 * A ray starts at a point and keeps one heading. A run is a list of corners, each joined to the next by a
 * straight stretch (an outline, once its curves are cut into short straight pieces).
 */
import { filter, isDefined, map, pipe } from 'remeda';

export interface Spot { x: number; y: number }
type Stretch = [from: Spot, to: Spot];

const cross = (a: Spot, b: Spot) => a.x * b.y - a.y * b.x;
const from = (a: Spot, to: Spot): Spot => ({ x: to.x - a.x, y: to.y - a.y });
const stretchesOf = (corners: Spot[]): Stretch[] => corners.slice(1).map((corner, i) => [corners[i], corner]);

/** A meeting this close to the ray's start, or to an end of a stretch, still counts: corners are rounded numbers. */
const SLACK = 1e-6;

/** How far along the ray it crosses a stretch. Nothing when it misses the stretch, or runs alongside it. */
const distanceAlong = (start: Spot, heading: Spot) => ([a, b]: Stretch): number | undefined => {
  const along = from(a, b), turn = cross(heading, along);
  if (Math.abs(turn) < 1e-9) return undefined;
  const toA = from(start, a);
  const distance = cross(toA, along) / turn, share = cross(toA, heading) / turn;
  const meets = distance >= -SLACK && share >= -SLACK && share <= 1 + SLACK;
  return meets ? Math.max(0, distance) : undefined;
};

/** How far a ray from `start`, heading one unit a step, travels before it meets the run. Nothing when it never does. */
export const distanceToRun = (start: Spot, heading: Spot, corners: Spot[]): number | undefined => {
  const distances = pipe(stretchesOf(corners), map(distanceAlong(start, heading)), filter(isDefined));
  return distances.length ? Math.min(...distances) : undefined;
};
