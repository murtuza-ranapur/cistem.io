/**
 * Marks: shapes that say something about the shapes around them. A callout points at one, a brace gathers
 * several, a milestone marks a moment and a divider keeps two parts apart.
 */
import { common } from '../styles/fields';
import type { ShapeDefinition } from '../core/model';
import { labelledBelow, plain } from './define';
import { arc, area, at, close, line, move, path, polygon, stroke } from './outline';

/**
 * A box with round corners (8) and a tail, 14 long, hanging from its bottom edge: the tail leaves the edge
 * between 22% and 35% of the way across and points down and to the left, to 15%.
 */
const corner = 8, tail = 14;
const near = at(0, corner), far = at(1, -corner), base = at(1, -tail), aboveBase = at(1, -tail - corner);
const turn = () => [near, near] as const;
export const callout = plain('callout', 'Callout', path(
  move(near, 0),
  line(far, 0), arc(1, near, ...turn()),
  line(1, aboveBase), arc(far, base, ...turn()),
  line(0.35, base), line(0.15, 1), line(0.22, base),
  line(near, base), arc(0, aboveBase, ...turn()),
  line(0, near), arc(near, 0, ...turn()),
  close()),
  { about: 'A remark that points at something', aliases: ['speech bubble', 'comment', 'remark', 'bubble', 'annotation'], contentArea: area(at(0, 8), at(0, 8), at(1, -8), at(1, -tail - 8)) });

/**
 * A curly bracket whose point is on the left, so it gathers what is to its right. Its four turns are 8 high
 * whatever its height; across, each takes half the box.
 */
const curl = 8;
const curled = () => [0.5, at(0, curl)] as const;
export const brace = plain('brace', 'Brace', path(
  move(1, 0),
  arc(0.5, at(0, curl), ...curled(), false),
  line(0.5, at(0.5, -curl)), arc(0, 0.5, ...curled()),
  arc(0.5, at(0.5, curl), ...curled()),
  line(0.5, at(1, -curl)), arc(1, 1, ...curled(), false)),
  { about: 'Gathers the things beside it', aliases: ['bracket', 'curly', 'group', 'range', 'span'], size: { width: 24, height: 120 }, style: { ...common, labelPosition: 'below' } });

/**
 * A diamond with a flag on it. The diamond is the bottom 60% of the box; the flagpole rises from its top to the
 * top of the box, and the flag flies to the right over the top fifth.
 */
export const milestone = plain('milestone', 'Milestone', path(
  polygon([0.5, 0.4], [1, 0.7], [0.5, 1], [0, 0.7]),
  stroke([0.5, 0.4], [0.5, 0], [1, 0.1], [0.5, 0.2])),
  { about: 'A moment that matters: a date, a release', aliases: ['flag', 'date', 'release', 'deadline', 'event', 'marker'], size: { width: 40, height: 64 }, style: labelledBelow });

/** A rule across the middle of its box. Its label sits above it. */
export const divider = plain('divider', 'Divider', path(stroke([0, 0.5], [1, 0.5])),
  { about: 'A rule between two parts of a diagram', aliases: ['rule', 'separator', 'line', 'split'], size: { width: 200, height: 16 }, connectable: false, style: { ...common, labelPosition: 'above' } });

export const marks: ShapeDefinition[] = [callout, brace, milestone, divider];
