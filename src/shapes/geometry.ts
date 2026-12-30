/**
 * Geometry: shapes with no meaning of their own. Corners are written as fractions of the box, worked out from
 * the regular figure, so each touches all four sides of its box and stretches with it. The circle is the one
 * that does not stretch: it stays round, in the middle of its box.
 */
import type { ShapeDefinition } from '../core/model';
import { labelledBelow, plain } from './define';
import { arc, area, at, close, halfShort, move, path, polygon } from './outline';

/** As big as fits: its radius is half the shorter side. Its label gets the square that fits inside it. */
const radius = () => [halfShort(0), halfShort(0)] as const;
const inSquare = 0.7071;
export const circle = plain('circle', 'Circle', path(
  move(0.5, halfShort(0.5, -1)),
  arc(halfShort(0.5), 0.5, ...radius()), arc(0.5, halfShort(0.5), ...radius()),
  arc(halfShort(0.5, -1), 0.5, ...radius()), arc(0.5, halfShort(0.5, -1), ...radius()),
  close()),
  { about: 'A circle that stays round', aliases: ['round', 'dot', 'connector', 'state', 'node'], size: { width: 80, height: 80 },
    contentArea: area(halfShort(0.5, -inSquare), halfShort(0.5, -inSquare), halfShort(0.5, inSquare), halfShort(0.5, inSquare)) });

/** Its label sits in the bottom half, where it is at least half as wide as the box. */
export const triangle = plain('triangle', 'Triangle', path(polygon([0.5, 0], [1, 1], [0, 1])),
  { about: 'A triangle, pointing up', aliases: ['warning', 'delta', 'up', 'merge'], size: { width: 96, height: 80 }, contentArea: area(0.25, 0.5, 0.75, at(1, -6)) });

export const pentagon = plain('pentagon', 'Pentagon', path(polygon([0.5, 0], [1, 0.382], [0.809, 1], [0.191, 1], [0, 0.382])),
  { about: 'A five-sided shape', aliases: ['five'], size: { width: 80, height: 76 }, contentArea: area(0.19, 0.3, 0.81, at(1, -6)) });

/** A regular octagon cuts each corner at 29.29% of the side. */
const cut = 0.2929;
export const octagon = plain('octagon', 'Octagon', path(polygon([cut, 0], [1 - cut, 0], [1, cut], [1, 1 - cut], [1 - cut, 1], [cut, 1], [0, 1 - cut], [0, cut])),
  { about: 'An eight-sided shape', aliases: ['stop', 'eight', 'halt'], size: { width: 80, height: 80 }, contentArea: area(0.15, 0.15, 0.85, 0.85) });

/** Five points: the outer corners of a regular star and the inner ones between them. Its label sits below it. */
export const star = plain('star', 'Star', path(polygon(
  [0.5, 0], [0.618, 0.382], [1, 0.382], [0.691, 0.618], [0.809, 1], [0.5, 0.7639], [0.191, 1], [0.309, 0.618], [0, 0.382], [0.382, 0.382])),
  { about: 'Something that matters', aliases: ['favourite', 'favorite', 'important', 'highlight', 'rating'], size: { width: 80, height: 76 }, style: labelledBelow });

/** Two bars, each a third of the box, crossing in the middle. Its label runs along the bar that lies across. */
const third = 1 / 3, twoThirds = 2 / 3;
export const cross = plain('cross', 'Cross', path(polygon(
  [third, 0], [twoThirds, 0], [twoThirds, third], [1, third], [1, twoThirds], [twoThirds, twoThirds],
  [twoThirds, 1], [third, 1], [third, twoThirds], [0, twoThirds], [0, third], [third, third])),
  { about: 'A plus', aliases: ['plus', 'add', 'medical', 'health'], size: { width: 80, height: 80 }, contentArea: area(at(0, 6), third, at(1, -6), twoThirds) });

/** A block arrow with a head at each end: each is 36 long, and the shaft is the middle 40% of its height. */
const head = 36;
export const twoWayArrow = plain('two-way-arrow', 'Two-way arrow', path(polygon(
  [0, 0.5], [at(0, head), 0], [at(0, head), 0.3], [at(1, -head), 0.3], [at(1, -head), 0],
  [1, 0.5], [at(1, -head), 1], [at(1, -head), 0.7], [at(0, head), 0.7], [at(0, head), 1])),
  { about: 'Goes both ways', aliases: ['double arrow', 'both ways', 'bidirectional', 'sync', 'exchange'], contentArea: area(at(0, head), 0.3, at(1, -head), 0.7) });

export const geometryShapes: ShapeDefinition[] = [circle, triangle, pentagon, octagon, star, cross, twoWayArrow];
