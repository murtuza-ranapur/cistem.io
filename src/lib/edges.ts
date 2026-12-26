/**
 * Setting something from one of its edges.
 *
 * A text is set from its left, its middle or its right; a block of lines grows down, both ways or up. Either
 * way, one point stays put and the thing reaches a share of its size before that point.
 */

/** The edge that stays put: across (left, center, right) or down the page (down, both, up). */
export type Edge = 'left' | 'center' | 'right' | 'down' | 'both' | 'up';

/** How much of the thing lies before the point it is set from. */
const SHARE_BEFORE: Record<Edge, number> = { left: 0, down: 0, center: 0.5, both: 0.5, right: 1, up: 1 };

/** Where something `size` long starts, when it is set from `point` by that edge. */
export function startWhenSetFrom(edge: Edge, point: number, size: number): number {
  return point - size * SHARE_BEFORE[edge];
}

/** The point something is set from by that edge, when it starts at `start` and is `size` long. */
export function pointSetFrom(edge: Edge, start: number, size: number): number {
  return start + size * SHARE_BEFORE[edge];
}
