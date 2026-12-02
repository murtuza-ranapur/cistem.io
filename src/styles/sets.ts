/**
 * The style sets and the app's defaults. A field added to "common" is a field every kind of shape has.
 * Changing a default here changes every diagram that doesn't set the field itself.
 */
import type { StyleSet } from '../core/style';

export const common: StyleSet = { name: 'common', appliesTo: 'every shape', fields: [
  { name: 'lineColor', type: 'color', appDefault: 'neutral' },
  { name: 'lineWidth', type: 'width', appDefault: 'medium' },
  { name: 'lineDash', type: 'dash', appDefault: 'solid' },
  { name: 'textColor', type: 'color', appDefault: 'neutral' },
  { name: 'font', type: 'font', appDefault: 'sans' },
  { name: 'textSize', type: 'size', appDefault: 'medium' },
  { name: 'bold', type: 'yes-no', appDefault: false },
  { name: 'italic', type: 'yes-no', appDefault: false },
  { name: 'align', type: 'align', appDefault: 'centre' },
] };

export const fill: StyleSet = { name: 'fill', appliesTo: 'chosen', fields: [
  { name: 'fillColor', type: 'color', appDefault: 'neutral' },
  { name: 'fillMode', type: 'fill-mode', appDefault: 'tint' },
] };

export const line: StyleSet = { name: 'line', appliesTo: 'chosen', fields: [
  { name: 'startMarker', type: 'marker', appDefault: 'none' },
  { name: 'endMarker', type: 'marker', appDefault: 'arrow' },
] };

export const canvas: StyleSet = { name: 'canvas', appliesTo: 'canvas', fields: [
  { name: 'background', type: 'pattern', appDefault: 'dots' },
  { name: 'backgroundColor', type: 'color', appDefault: 'neutral' },
] };
