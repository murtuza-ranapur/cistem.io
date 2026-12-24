/**
 * The style types: what a style field's value can be. Each is a named set of choices; named values follow the
 * light or dark theme and can't smuggle odd values into a file. A new type is one line here.
 */
import * as z from 'zod';
import type { Capability } from '../core/properties';
import { yesNo } from '../capabilities/yes-no';

const choice = (type: string, values: readonly [string, ...string[]]): Capability & { choices: readonly string[] } =>
  ({ type, called: `one of ${values.join(', ')}`, schema: z.enum(values), choices: values });

/**
 * A colour: one of the named ones, which follow the light or dark theme ("neutral" is the theme's own colour for
 * the thing: the panel for a fill, the text colour for text), or an exact colour written #rrggbb, which doesn't.
 */
const NAMED = ['neutral', 'blue', 'violet', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'slate'] as const;
export const HEX = /^#[0-9a-f]{6}$/;
export const color: Capability & { choices: readonly string[] } = {
  type: 'color', called: `one of ${NAMED.join(', ')}, or a colour written like #ff8800`, choices: NAMED,
  schema: z.union([z.enum(NAMED), z.string().regex(HEX)]),
};
export const dash = choice('dash', ['solid', 'dashed', 'dotted']);
export const width = choice('width', ['thin', 'medium', 'thick']);
export const font = choice('font', ['sans', 'serif', 'mono', 'comic', 'hand']);
/** Clean lines, or drawn by hand (any outline, through Rough.js). */
export const look = choice('look', ['clean', 'sketch']);
/** How a hand-drawn shape is filled. */
export const sketchFill = choice('sketch-fill', ['hatch', 'cross-hatch', 'dots', 'zigzag', 'solid']);
export const size = choice('size', ['small', 'medium', 'large', 'x-large', 'huge']);
export const align = choice('align', ['left', 'centre', 'right']);
export const fillMode = choice('fill-mode', ['tint', 'solid', 'outline']);
export const marker = choice('marker', ['none', 'arrow', 'open-arrow', 'triangle', 'diamond', 'filled-diamond', 'circle', 'crows-foot']);
export const pattern = choice('pattern', ['dots', 'grid', 'plain']);
/** Where a label sits: inside at the top, middle or bottom, or outside above or below the shape. */
export const labelPosition = choice('label-position', ['top', 'middle', 'bottom', 'above', 'below']);

/** How a line runs: straight from bend to bend, curved through them, in level and upright runs that find their own way, or in one smooth sweep from the side of one shape to the side of another. */
export const route = choice('route', ['straight', 'curved', 'elbow', 'smooth']);

export const styleTypes = [color, dash, width, font, size, align, labelPosition, fillMode, marker, pattern, look, sketchFill, route, yesNo];
