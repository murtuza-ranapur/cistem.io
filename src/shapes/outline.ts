/**
 * Short ways to write an outline, so a shape's definition reads like a description of the shape.
 *
 * A Measure is written `at(fraction, offset)`: at(0) is the near edge, at(1) the far edge, at(1, -10) is 10 in
 * from the far edge. `at(0).plus('radius')` adds a property; `at(1).minus('radius')` takes it away.
 */
import type { ContentArea, Measure, Path, PathStep } from '../core/model';

export interface At extends Measure { plus(property: string, times?: number): Measure; minus(property: string, times?: number): Measure }

export const at = (fraction: number, offset = 0): At => ({
  fraction, offset,
  plus(property, times = 1) { return { fraction, offset, offsetFrom: property, offsetTimes: times }; },
  minus(property, times = 1) { return { fraction, offset, offsetFrom: property, offsetTimes: -times }; },
});
const plain = ({ fraction, offset, offsetFrom, offsetTimes }: Measure): Measure => ({ fraction, offset, ...(offsetFrom !== undefined && { offsetFrom, offsetTimes: offsetTimes ?? 1 }) });

type M = Measure | number;
const m = (v: M): Measure => plain(typeof v === 'number' ? at(v) : v);

export const move = (x: M, y: M): PathStep => ({ kind: 'move', x: m(x), y: m(y), controls: [] });
/** Starts a piece that is filled a shade off the shape's fill: the lit or shadowed face of something 3D. */
export const shaded = (x: M, y: M): PathStep => ({ ...move(x, y), shade: true });
export const line = (x: M, y: M): PathStep => ({ kind: 'line', x: m(x), y: m(y), controls: [] });
/** A curve to x, y, pulled by two control points. */
export const curve = (x1: M, y1: M, x2: M, y2: M, x: M, y: M): PathStep => ({ kind: 'curve', x: m(x), y: m(y), controls: [m(x1), m(y1), m(x2), m(y2)] });
/** An arc to x, y with the given radii, the short way round. */
export const arc = (x: M, y: M, rx: M, ry: M, clockwise = true): PathStep => ({ kind: 'arc', x: m(x), y: m(y), controls: [m(rx), m(ry)], clockwise });
export const close = (): PathStep => ({ kind: 'close', x: at(0), y: at(0), controls: [] });

export const path = (...steps: PathStep[]): Path => ({ steps });

/** A content area from its four edges: where content may start and end, across and down. */
export const area = (left: M, top: M, right: M, bottom: M): ContentArea => ({ left: m(left), top: m(top), right: m(right), bottom: m(bottom) });
/** The whole shape, less a margin all round. */
export const inset = (margin: number): ContentArea => area(at(0, margin), at(0, margin), at(1, -margin), at(1, -margin));
