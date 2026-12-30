/**
 * People and things: what a sketch of a system has in it that is not a box. Each is still only an outline; the
 * extra strokes (a server's lights, a browser's bar) are lines drawn on it, never filled.
 */
import type { ShapeDefinition } from '../core/model';
import { labelledBelow, plain } from './define';
import { arc, area, at, close, line, move, path, polygon, ring, roundCornered, shaded, stroke } from './outline';

/**
 * A head and shoulders in one piece. The head is an ellipse a quarter of the box wide and a fifth of it high,
 * touching the top; the shoulders are the top half of an ellipse as wide as the box. The two cross at the neck,
 * 0.3844 and 0.6156 of the way across and 0.3773 of the way down.
 */
const neck = { left: 0.3844, right: 0.6156, down: 0.3773 };
const head = () => [0.25, 0.2] as const, shoulders = () => [0.5, 0.64] as const;
export const person = plain('person', 'Person', path(
  move(0, 1),
  arc(neck.left, neck.down, ...shoulders()),
  arc(0.5, 0, ...head()), arc(neck.right, neck.down, ...head()),
  arc(1, 1, ...shoulders()),
  close()),
  { about: 'A user, a team or anyone who takes part', aliases: ['user', 'actor', 'customer', 'people', 'team', 'human'], size: { width: 64, height: 80 }, style: labelledBelow });

/** Four bumps over a flat base, written as fractions of the box so it stretches like any shape. */
export const cloud = plain('cloud', 'Cloud', path(
  move(0.1856, 1),
  arc(0.1556, 0.3714, 0.1697, 0.3138),
  arc(0.555, 0.2237, 0.2097, 0.3876),
  arc(0.8546, 0.4083, 0.1697, 0.3138),
  arc(0.8246, 1, 0.1598, 0.2953),
  close()),
  { about: 'The internet, a provider, something outside', aliases: ['internet', 'network', 'provider', 'third party', 'saas', 'external'], size: { width: 120, height: 64 }, contentArea: area(0.2, 0.42, 0.8, at(1, -6)) });

/** A cylinder on its side: the body, and its right end, a shaded ellipse 12 wide either side of its middle. */
const end = 12;
const ended = () => [at(0, end), 0.5] as const;
export const queue = plain('queue', 'Queue', path(
  move(at(0, end), 0),
  line(at(1, -end), 0), arc(1, 0.5, ...ended()), arc(at(1, -end), 1, ...ended()),
  line(at(0, end), 1), arc(0, 0.5, ...ended()), arc(at(0, end), 0, ...ended()),
  close(),
  shaded(at(1, -end), 0), arc(1, 0.5, ...ended()), arc(at(1, -end), 1, ...ended()), arc(at(1, -2 * end), 0.5, ...ended()), arc(at(1, -end), 0, ...ended()), close()),
  { about: 'Messages waiting their turn', aliases: ['pipe', 'messages', 'topic', 'stream', 'buffer', 'kafka', 'sqs'], contentArea: area(at(0, end), at(0, 8), at(1, -2 * end - 4), at(1, -8)) });

/** A rack of three units: two rules across it, and a light, 12 long, at the left of each unit. */
const unit = (nth: number) => (2 * nth + 1) / 6;
const light = (nth: number) => stroke([at(0, 10), unit(nth)], [at(0, 22), unit(nth)]);
export const server = plain('server', 'Server', path(
  roundCornered(4),
  stroke([0, 1 / 3], [1, 1 / 3]), stroke([0, 2 / 3], [1, 2 / 3]),
  light(0), light(1), light(2)),
  { about: 'A machine', aliases: ['machine', 'host', 'node', 'vm', 'instance', 'rack', 'computer'], size: { width: 80, height: 96 }, style: labelledBelow });

/** A window: a bar 20 deep across the top with three buttons in it. */
const bar = 20;
export const browser = plain('browser', 'Browser', path(
  roundCornered(6),
  stroke([0, at(0, bar)], [1, at(0, bar)]),
  ring(12, bar / 2, 2), ring(22, bar / 2, 2), ring(32, bar / 2, 2)),
  { about: 'A web page or a window', aliases: ['web', 'page', 'site', 'window', 'frontend', 'ui', 'app'], size: { width: 160, height: 104 }, contentArea: area(at(0, 8), at(0, bar + 8), at(1, -8), at(1, -8)) });

/** A phone: round corners, and the bar it is swiped up by, across the middle 30% near the bottom. */
export const mobile = plain('mobile', 'Phone', path(
  roundCornered(10),
  stroke([0.35, at(1, -8)], [0.65, at(1, -8)])),
  { about: 'A phone or an app on one', aliases: ['mobile', 'app', 'ios', 'android', 'device', 'handset'], size: { width: 64, height: 112 }, contentArea: area(at(0, 6), at(0, 10), at(1, -6), at(1, -16)) });

/** A tab 10 high over the left 40% of the top, its right end sloping down over 8. */
const tab = 10;
export const folder = plain('folder', 'Folder', path(polygon([0, 0], [at(0.4, -8), 0], [0.4, at(0, tab)], [1, at(0, tab)], [1, 1], [0, 1])),
  { about: 'A group of files', aliases: ['directory', 'dir', 'files', 'bucket', 'package'], contentArea: area(at(0, 8), at(0, tab + 8), at(1, -8), at(1, -8)) });

/** A page with its top right corner folded down: the fold is 16 each way. */
const fold = 16;
export const file = plain('file', 'File', path(
  polygon([0, 0], [at(1, -fold), 0], [1, at(0, fold)], [1, 1], [0, 1]),
  stroke([at(1, -fold), 0], [at(1, -fold), at(0, fold)], [1, at(0, fold)])),
  { about: 'One file', aliases: ['doc', 'csv', 'json', 'config', 'script', 'log'], size: { width: 80, height: 96 }, contentArea: area(at(0, 8), at(0, fold + 4), at(1, -8), at(1, -8)) });

export const things: ShapeDefinition[] = [person, cloud, queue, server, browser, mobile, folder, file];
