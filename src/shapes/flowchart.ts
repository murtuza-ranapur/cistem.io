/**
 * The flowchart set: the shapes a flowchart uses besides a box, a diamond and a document. Each is an outline and
 * where its label fits, like every plain shape.
 */
import type { ShapeDefinition } from '../core/model';
import { plain } from './define';
import { arc, area, at, close, curve, halfShort, line, move, path, polygon, stroke } from './outline';

/** How far a slanted side leans, whatever the shape's size. */
const lean = 18;
const betweenLeans = area(at(0, lean), at(0, 8), at(1, -lean), at(1, -8));

/** A box whose ends are half circles, however it is stretched: its corners are half its shorter side. */
const round = () => [halfShort(0), halfShort(0)] as const;
export const pill = plain('pill', 'Pill', path(
  move(halfShort(0), 0),
  line(halfShort(1, -1), 0), arc(1, halfShort(0), ...round()),
  line(1, halfShort(1, -1)), arc(halfShort(1, -1), 1, ...round()),
  line(halfShort(0), 1), arc(0, halfShort(1, -1), ...round()),
  line(0, halfShort(0)), arc(halfShort(0), 0, ...round()),
  close()),
  { about: 'Where a flow starts or ends', aliases: ['start', 'end', 'terminator', 'stadium', 'capsule'], contentArea: area(halfShort(0, 0.5), at(0, 6), halfShort(1, -0.5), at(1, -6)) });

export const parallelogram = plain('parallelogram', 'Parallelogram', path(polygon([at(0, lean), 0], [1, 0], [at(1, -lean), 1], [0, 1])),
  { about: 'Something read in or written out', aliases: ['input', 'output', 'data', 'io'], contentArea: betweenLeans });

/** Wide at the top, narrow at the bottom: a step a person does by hand. */
export const trapezoid = plain('trapezoid', 'Trapezoid', path(polygon([0, 0], [1, 0], [at(1, -lean), 1], [at(0, lean), 1])),
  { about: 'A step done by hand', aliases: ['manual', 'manual operation'], contentArea: betweenLeans });

/** A box with a bar down each side, 12 in. */
const bar = 12;
export const predefinedProcess = plain('predefined-process', 'Predefined process', path(
  polygon([0, 0], [1, 0], [1, 1], [0, 1]),
  stroke([at(0, bar), 0], [at(0, bar), 1]),
  stroke([at(1, -bar), 0], [at(1, -bar), 1])),
  { about: 'A step that is defined somewhere else', aliases: ['subroutine', 'subprocess', 'procedure', 'function'], contentArea: area(at(0, bar + 6), at(0, 8), at(1, -bar - 6), at(1, -8)) });

/** Both ends curve the same way, 12 deep: the left one out of the box's side, the right one into it. */
const bow = 12;
const bowed = () => [at(0, bow), 0.5] as const;
export const storedData = plain('stored-data', 'Stored data', path(
  move(at(0, bow), 0),
  line(1, 0), arc(at(1, -bow), 0.5, ...bowed(), false), arc(1, 1, ...bowed(), false),
  line(at(0, bow), 1), arc(0, 0.5, ...bowed()), arc(at(0, bow), 0, ...bowed()),
  close()),
  { about: 'Data that is kept', aliases: ['data', 'storage', 'stored'], contentArea: area(at(0, bow + 4), at(0, 8), at(1, -bow - 4), at(1, -8)) });

/** A point on the left, 20 long, and a round end on the right, 16 deep. */
const point = 20, bulge = 16;
const bulged = () => [at(0, bulge), 0.5] as const;
export const display = plain('display', 'Display', path(
  move(at(0, point), 0),
  line(at(1, -bulge), 0), arc(1, 0.5, ...bulged()), arc(at(1, -bulge), 1, ...bulged()),
  line(at(0, point), 1), line(0, 0.5),
  close()),
  { about: 'Something shown to a person', aliases: ['screen', 'output', 'show'], contentArea: area(at(0, point), at(0, 8), at(1, -bulge), at(1, -8)) });

/** A box that ends in a point at the bottom, from 60% of the way down. */
export const offPage = plain('off-page', 'Off-page connector', path(polygon([0, 0], [1, 0], [1, 0.6], [0.5, 1], [0, 0.6])),
  { about: 'The flow carries on in another diagram', aliases: ['off page', 'continue', 'link', 'jump'], size: { width: 80, height: 80 }, contentArea: area(at(0, 8), at(0, 8), at(1, -8), 0.6) });

/**
 * Three pages, each 6 up and 6 right of the one in front. The first piece is all three together; the two
 * strokes are the top and right edges of the front page and of the one behind it. The front page's bottom edge
 * waves like a document's.
 */
const step = 6, wave = 10;
const frontRight = at(1, -2 * step), frontBottom = at(1, -wave);
export const multiDocument = plain('multi-document', 'Documents', path(
  move(0, at(0, 2 * step)),
  line(at(0, step), at(0, 2 * step)), line(at(0, step), at(0, step)),
  line(at(0, 2 * step), at(0, step)), line(at(0, 2 * step), 0),
  line(1, 0), line(1, at(1, -wave - 2 * step)),
  line(at(1, -step), at(1, -wave - 2 * step)), line(at(1, -step), at(1, -wave - step)),
  line(frontRight, at(1, -wave - step)), line(frontRight, frontBottom),
  curve(at(0.66, -0.66 * 2 * step), at(1, -30), at(0.33, -0.33 * 2 * step), at(1, 12), 0, frontBottom),
  close(),
  stroke([at(0, step), at(0, 2 * step)], [frontRight, at(0, 2 * step)], [frontRight, at(1, -wave - step)]),
  stroke([at(0, 2 * step), at(0, step)], [at(1, -step), at(0, step)], [at(1, -step), at(1, -wave - 2 * step)])),
  { about: 'Several pages', aliases: ['multi document', 'pages', 'reports', 'files'], size: { width: 120, height: 80 }, contentArea: area(at(0, 8), at(0, 2 * step + 8), at(1, -2 * step - 8), at(1, -30)) });

/** A step in a row of steps: a notch on the left and a point on the right, each 18 deep. */
export const chevron = plain('chevron', 'Chevron', path(polygon([0, 0], [at(1, -lean), 0], [1, 0.5], [at(1, -lean), 1], [0, 1], [at(0, lean), 0.5])),
  { about: 'One step in a row of steps', aliases: ['step', 'stage', 'phase', 'process arrow'], contentArea: area(at(0, lean + 4), at(0, 8), at(1, -lean), at(1, -8)) });

export const flowchartShapes: ShapeDefinition[] = [pill, parallelogram, trapezoid, predefinedProcess, storedData, display, offPage, multiDocument, chevron];
