/**
 * Free-form: the kind of canvas that adds nothing. Every plain shape, no adapters. It is the base the other kinds
 * are measured against: whatever they show can also be drawn here by hand.
 *
 * The order here is the order of the palette, and each category is a heading in it. A sticky note is accepted
 * but has its own tool, so it is not offered.
 */
import { FREEFORM } from '../core/model';
import type { CanvasKind } from '../core/kind';

export const freeform: CanvasKind = {
  id: FREEFORM,
  name: 'Free-form',
  categories: [
    { name: 'Shapes', definitions: ['rectangle', 'rounded-box', 'ellipse', 'circle', 'diamond', 'triangle', 'hexagon', 'cylinder', 'document', 'block-arrow', 'frame', 'text', 'arrow', 'image'] },
    { name: 'Flowchart', definitions: ['pill', 'parallelogram', 'trapezoid', 'predefined-process', 'stored-data', 'display', 'off-page', 'multi-document', 'chevron'] },
    { name: 'People and things', definitions: ['person', 'cloud', 'queue', 'server', 'browser', 'mobile', 'folder', 'file'] },
    { name: 'Marks', definitions: ['callout', 'brace', 'milestone', 'divider'] },
    { name: 'More shapes', definitions: ['pentagon', 'octagon', 'star', 'cross', 'two-way-arrow'] },
    { name: 'Notes', definitions: ['sticky'], hidden: true },
  ],
  adapters: [],
};
