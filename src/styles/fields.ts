/**
 * The style fields and the app's defaults. Changing a default here changes every diagram that doesn't set the
 * field itself. A new field is one entry here; to give it to every kind of shape, add it to `common` below too.
 */
import type { StyleField, StyleMap } from '../core/style';

const field = (name: string, type: string, appDefault: unknown, forWhat: 'shape' | 'canvas' = 'shape'): StyleField => ({ name, type, appDefault, for: forWhat });

export const styleFields: StyleField[] = [
  // every kind of shape
  field('lineColor', 'color', 'neutral'),
  field('lineWidth', 'width', 'medium'),
  field('lineDash', 'dash', 'solid'),
  field('look', 'look', 'clean'),
  field('textColor', 'color', 'neutral'),
  field('font', 'font', 'sans'),
  field('textSize', 'size', 'medium'),
  field('bold', 'yes-no', false),
  field('italic', 'yes-no', false),
  field('align', 'align', 'centre'),
  field('labelPosition', 'label-position', 'middle'),
  // shapes with an inside
  field('fillColor', 'color', 'neutral'),
  field('fillMode', 'fill-mode', 'tint'),
  field('fillStyle', 'sketch-fill', 'hatch'),
  // lines
  field('startMarker', 'marker', 'none'),
  field('endMarker', 'marker', 'arrow'),
  field('curved', 'yes-no', false),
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
/** How a line runs: straight from bend to bend, or curved through them. */
export const route = takes('curved');
