/**
 * The plain shapes: each is an outline and a few yes-or-no answers, and nothing else. No code draws a
 * rectangle; the outline below is all there is to it.
 */
import { common, ends, run, fill, text as textFields } from '../styles/fields';
import type { ShapeDefinition } from '../core/model';
import { arc, area, at, close, curve, inset, line, move, path, shaded } from './outline';

const plain = (id: string, name: string, outline: ShapeDefinition['outline'], more: Partial<ShapeDefinition> = {}): ShapeDefinition =>
  ({ id, version: 1, name, outline, contentArea: inset(8), canContain: false, connectable: true, canHaveLogo: false, properties: [], style: { ...common, ...fill }, ...more });

export const rectangle = plain('rectangle', 'Rectangle', path(move(0, 0), line(1, 0), line(1, 1), line(0, 1), close()),
  { about: 'A plain box', aliases: ['box', 'square', 'process'] });

/** Corners of a size the user sets with the "radius" property; they keep that size however the box is stretched. */
const r = 'radius';
export const roundedBox = plain('rounded-box', 'Rounded box', path(
  move(at(0).plus(r), 0),
  line(at(1).minus(r), 0), arc(1, at(0).plus(r), at(0).plus(r), at(0).plus(r)),
  line(1, at(1).minus(r)), arc(at(1).minus(r), 1, at(0).plus(r), at(0).plus(r)),
  line(at(0).plus(r), 1), arc(0, at(1).minus(r), at(0).plus(r), at(0).plus(r)),
  line(0, at(0).plus(r)), arc(at(0).plus(r), 0, at(0).plus(r), at(0).plus(r)),
  close()), { about: 'A box with round corners', aliases: ['rounded', 'start', 'end', 'terminator'], properties: [{ name: r, type: 'number', many: false, defaultValue: 10, fields: [] }] });

/** Four quarter arcs whose radii are half the box, so it stretches from a circle into any ellipse. */
export const ellipse = plain('ellipse', 'Ellipse', path(
  move(0.5, 0), arc(1, 0.5, 0.5, 0.5), arc(0.5, 1, 0.5, 0.5), arc(0, 0.5, 0.5, 0.5), arc(0.5, 0, 0.5, 0.5), close()),
  // the rectangle that just fits inside an ellipse: about 15% in from each side
  { about: 'A circle or oval', aliases: ['circle', 'oval', 'state'], contentArea: area(0.146, 0.146, 0.854, 0.854) });

/** Content sits in the middle half, so a diamond needs twice the room a rectangle does for the same label. */
export const diamond = plain('diamond', 'Diamond', path(move(0.5, 0), line(1, 0.5), line(0.5, 1), line(0, 0.5), close()),
  { about: 'A decision', aliases: ['decision', 'choice', 'rhombus'], contentArea: area(0.25, 0.25, 0.75, 0.75) });

export const hexagon = plain('hexagon', 'Hexagon', path(move(0.25, 0), line(0.75, 0), line(1, 0.5), line(0.75, 1), line(0.25, 1), line(0, 0.5), close()),
  { about: 'A six-sided shape', aliases: ['preparation'], contentArea: area(0.25, at(0, 8), 0.75, at(1, -8)) });

/** Two pieces: the body, and the top, a shaded ellipse whose front edge is the rim. The rim is 12 deep whatever the cylinder's height. */
const rim = 12;
export const cylinder = plain('cylinder', 'Cylinder', path(
  move(0, at(0, rim)),
  arc(0.5, 0, 0.5, at(0, rim)), arc(1, at(0, rim), 0.5, at(0, rim)),
  line(1, at(1, -rim)),
  arc(0.5, 1, 0.5, at(0, rim)), arc(0, at(1, -rim), 0.5, at(0, rim)),
  close(),
  shaded(0, at(0, rim)), arc(0.5, 0, 0.5, at(0, rim)), arc(1, at(0, rim), 0.5, at(0, rim)), arc(0.5, at(0, 2 * rim), 0.5, at(0, rim)), arc(0, at(0, rim), 0.5, at(0, rim)), close()),
  { about: 'A store of data', aliases: ['database', 'db', 'storage', 'disk'], contentArea: area(at(0, 8), at(0, 2 * rim + 4), at(1, -8), at(1, -rim)) });

/** A page with a wavy bottom edge: the one plain shape here that needs a curve. */
export const document = plain('document', 'Document', path(
  move(0, 0), line(1, 0), line(1, at(1, -10)),
  curve(0.66, at(1, -30), 0.33, at(1, 12), 0, at(1, -10)),
  close()), { about: 'A page', aliases: ['page', 'file', 'report'], contentArea: area(at(0, 8), at(0, 8), at(1, -8), at(1, -30)) });

/** A frame that holds other shapes. Its title sits in a 28-high strip at the top; what is inside keeps 12 clear of the edges. */
export const frame = plain('frame', 'Frame', rectangle.outline, {
  about: 'A frame that holds other shapes', aliases: ['group', 'container', 'boundary', 'zone'], size: { width: 320, height: 200 },
  canContain: true, contentArea: area(at(0, 12), at(0, 28), at(1, -12), at(1, -12)), style: { ...common, ...fill, lineDash: 'dashed', labelPosition: 'top' } });

/** A note: not something a line can be attached to. What it says is a Markdown property. */
export const sticky = plain('sticky', 'Sticky note', rectangle.outline, { connectable: false, properties: [{ name: 'text', type: 'markdown', many: false, defaultValue: '', fields: [] }], style: { ...common, ...fill, fillColor: 'amber' } });

/**
 * A big arrow pointing right: a shaft and a head. The head is 36 long however the arrow is stretched, and the
 * shaft is the middle 40% of its height. Pure data, like every shape here.
 */
const head = 36;
export const blockArrow = plain('block-arrow', 'Block arrow', path(
  move(0, 0.3), line(at(1, -head), 0.3), line(at(1, -head), 0), line(1, 0.5), line(at(1, -head), 1), line(at(1, -head), 0.7), line(0, 0.7), close()),
  { about: 'A big arrow', aliases: ['arrow', 'flow', 'next', 'big arrow'], contentArea: area(at(0, 8), 0.3, at(1, -head), 0.7) });

/**
 * Text on its own. It takes only the text style fields, so no border or fill is drawn; its outline is there to be
 * selected and grabbed by. It grows to fit what it says.
 */
export const text = plain('text', 'Text', rectangle.outline, {
  about: 'Text on its own', aliases: ['label', 'caption', 'heading', 'title', 'words'], size: { width: 120, height: 28 }, icon: 'M8 5h14M15 5v13',
  contentArea: inset(4), style: { ...textFields },
});

/**
 * A picture. Its outline is only there to be selected and grabbed by; the "image" renderer draws the picture,
 * which keeps its proportions inside the box. It takes the text fields for a caption, which sits below it.
 */
export const image = plain('image', 'Image', rectangle.outline, {
  about: 'A picture from your computer (or paste or drop one onto the canvas)', aliases: ['picture', 'photo', 'logo', 'screenshot', 'png', 'jpg'],
  // a frame with round corners, hills and a sun
  icon: 'M6 3h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M4 16l6-6 5 5 3-3 8 7 M21.6 8a1.6 1.6 0 1 1-3.2 0a1.6 1.6 0 1 1 3.2 0z',
  renderer: 'image', contentArea: inset(0),
  properties: [{ name: 'src', type: 'image', many: false, fields: [] }],
  style: { ...textFields, labelPosition: 'below' },
});

/** A line has no outline of its own: it is drawn from its ends and bends. */
export const arrow = plain('arrow', 'Line', path(), {
  about: 'An arrow: drag its ends onto shapes', aliases: ['arrow', 'connector', 'edge', 'link'], icon: 'M3 18L25 5M19 5h6v6',
  line: true, connectable: false, style: { ...common, ...ends, ...run },
});

export const plainShapes: ShapeDefinition[] = [rectangle, roundedBox, ellipse, diamond, hexagon, cylinder, document, blockArrow, frame, sticky, text, image, arrow];
