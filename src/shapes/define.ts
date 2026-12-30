/**
 * How a plain shape is written: an id, a name, an outline, and whatever it says differently from the usual.
 * The usual: content 8 in from the edges, a line can be attached, nothing can be put inside, it has a fill.
 */
import { common, fill } from '../styles/fields';
import type { ShapeDefinition } from '../core/model';
import { inset } from './outline';

export const plain = (id: string, name: string, outline: ShapeDefinition['outline'], more: Partial<ShapeDefinition> = {}): ShapeDefinition =>
  ({ id, version: 1, name, outline, contentArea: inset(8), canContain: false, connectable: true, canHaveLogo: false, properties: [], style: { ...common, ...fill }, ...more });

/** The style of a shape whose label sits under it, because its inside is a picture (a person, a server). */
export const labelledBelow = { ...common, ...fill, labelPosition: 'below' };
