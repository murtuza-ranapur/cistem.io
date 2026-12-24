/**
 * The style fields and the app's defaults. Changing a default here changes every diagram that doesn't set the
 * field itself. A new field is one entry here; to give it to every kind of shape, add it to `common` below too.
 */
import type { StyleField, StyleMap } from '../core/style';

const field = (name: string, type: string, appDefault: unknown, group?: string, when?: Record<string, unknown>): StyleField =>
  ({ name, type, appDefault, for: group === 'canvas' ? 'canvas' : 'shape', ...(group && group !== 'canvas' && { group }), ...(when && { when }) });

/** The groups style fields are shown in, in order, and what each is called. */
export const styleGroups: { id: string; label: string }[] = [
  { id: 'colour', label: 'Colour' }, { id: 'fill', label: 'Fill' }, { id: 'line', label: 'Line' }, { id: 'ends', label: 'Ends' },
  { id: 'route', label: 'Route' }, { id: 'text', label: 'Text' }, { id: 'look', label: 'Look' },
];

export const styleFields: StyleField[] = [
  // every kind of shape
  field('lineColor', 'color', 'neutral', 'line'),
  field('lineWidth', 'width', 'medium', 'line'),
  field('lineDash', 'dash', 'solid', 'line'),
  field('look', 'look', 'clean', 'look'),
  field('textColor', 'color', 'neutral', 'text'),
  field('font', 'font', 'sans', 'text'),
  field('textSize', 'size', 'medium', 'text'),
  field('bold', 'yes-no', false, 'text'),
  field('italic', 'yes-no', false, 'text'),
  field('align', 'align', 'centre', 'text'),
  field('labelPosition', 'label-position', 'middle', 'text'),
  // shapes with an inside
  field('fillColor', 'color', 'neutral', 'fill'),
  field('fillMode', 'fill-mode', 'tint', 'fill'),
  field('fillStyle', 'sketch-fill', 'hatch', 'fill', { look: 'sketch' }),
  // lines
  field('startMarker', 'marker', 'none', 'ends'),
  field('endMarker', 'marker', 'arrow', 'ends'),
  field('route', 'route', 'straight', 'route'),
  // the canvas itself
  field('background', 'pattern', 'dots', 'canvas'),
  field('backgroundColor', 'color', 'neutral', 'canvas'),
];

/** Keys with no value: "takes these fields, and inherits them". For writing kinds' style maps. */
const takes = (...names: string[]): StyleMap => Object.fromEntries(names.map(n => [n, null]));
/** What a label looks like and where it sits: every kind of shape takes these. */
export const text = takes('textColor', 'font', 'textSize', 'bold', 'italic', 'align', 'labelPosition');
/** Every kind of shape with an outline takes these. */
export const common = { ...takes('lineColor', 'lineWidth', 'lineDash', 'look'), ...text };
/** Shapes with an inside. */
export const fill = takes('fillColor', 'fillMode', 'fillStyle');
/** Lines: a mark at each end. */
export const ends = takes('startMarker', 'endMarker');
/** How a line runs: straight, curved, in elbow runs, or in one smooth sweep from side to side. */
export const run = takes('route');
