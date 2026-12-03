/** The free-form palette: one tile per plain shape. Each tile's picture is the shape's own outline, drawn small. */
import type { ShapeDefinition } from '../../core/model';
import { outlinePathData } from '../../core/outline';
import { catalogue } from '../../domain/freeform';
import type { PaletteItem, PaletteSection } from '../../palette/types';
import { addLine, addPictures, addShape } from './actions';
import { docOf } from '../shared';
import { boxesOf, frameAt } from './model';

/** What the palette offers, in order, then a line. Sticky notes are already on every canvas. */
const OFFERED: { id: string; about: string; aliases?: string[] }[] = [
  { id: 'rectangle', about: 'A plain box', aliases: ['box', 'square', 'process'] },
  { id: 'rounded-box', about: 'A box with round corners', aliases: ['rounded', 'start', 'end', 'terminator'] },
  { id: 'ellipse', about: 'A circle or oval', aliases: ['circle', 'oval', 'state'] },
  { id: 'diamond', about: 'A decision', aliases: ['decision', 'choice', 'rhombus'] },
  { id: 'hexagon', about: 'A six-sided shape', aliases: ['preparation'] },
  { id: 'cylinder', about: 'A store of data', aliases: ['database', 'db', 'storage', 'disk'] },
  { id: 'document', about: 'A page', aliases: ['page', 'file', 'report'] },
  { id: 'block-arrow', about: 'A big arrow', aliases: ['arrow', 'flow', 'next', 'big arrow'] },
  { id: 'frame', about: 'A frame that holds other shapes', aliases: ['group', 'container', 'boundary', 'zone'] },
  { id: 'text', about: 'Text on its own', aliases: ['label', 'caption', 'heading', 'title', 'words'] },
];

/** Drawn at a shape's usual size and scaled down, so fixed parts (a corner, a cylinder's rim) keep their proportion. */
const icon = (definition: ShapeDefinition) => definition.id === 'text'
  ? <svg className="ff-ico" viewBox="0 0 30 22" aria-hidden="true"><path d="M8 5h14M15 5v13" /></svg>
  : (
  <svg className={'ff-ico' + (definition.canContain ? ' holds' : '')} viewBox="-6 -6 132 72" aria-hidden="true">
    <path d={outlinePathData({ id: 'icon', definition: definition.id, location: { x: 0, y: 0 }, size: { width: 120, height: 60 }, properties: { radius: 16 } }, definition)} />
  </svg>
);

export function usePalette(): PaletteSection[] {
  return [{ title: 'Shapes', compact: true, items: OFFERED.flatMap((o): PaletteItem[] => {
    const definition = catalogue.definitions[o.id]; if (!definition) return [];
    const size = definition.canContain ? { w: 320, h: 200 } : definition.id === 'text' ? { w: 120, h: 28 } : { w: 120, h: 60 };
    return [{
      key: o.id, label: definition.name, about: o.about, aliases: o.aliases ?? [], icon: icon(definition),
      attrs: { 'data-fftool': o.id },
      place: {
        ...size, drop: (at: { x: number; y: number }) => addShape(o.id, at),
        // the frame it would land in lights up
        preview: (at: { x: number; y: number }) => {
          const doc = docOf('freeform'), frame = frameAt(doc, { x: at.x + size.w / 2, y: at.y + size.h / 2 }), b = frame && boxesOf(doc).get(frame.id);
          return b ? { highlight: { box: { x: b.x, y: b.y, w: b.width, h: b.height }, label: `Into ${frame!.label ?? 'frame'}` } } : {};
        },
      },
      add: (at?: { x: number; y: number }) => addShape(o.id, at ? { x: at.x - size.w / 2, y: at.y - size.h / 2 } : undefined),
    }];
  }).concat([{
    key: 'line', label: 'Line', about: 'An arrow: drag its ends onto shapes', aliases: ['arrow', 'connector', 'edge', 'link'],
    icon: <svg className="ff-ico" viewBox="0 0 30 22" aria-hidden="true"><path d="M3 18L25 5" /><path d="M19 5h6v6" /></svg>,
    attrs: { 'data-fftool': 'line' },
    place: { w: 160, h: 8, drop: (at: { x: number; y: number }) => addLine({ x: at.x + 80, y: at.y }) },
    add: (at?: { x: number; y: number }) => addLine(at),
  }, {
    key: 'image', label: 'Image', about: 'A picture from your computer (or paste or drop one onto the canvas)', aliases: ['picture', 'photo', 'logo', 'screenshot', 'png', 'jpg'],
    icon: <svg className="ff-ico" viewBox="0 0 30 22" aria-hidden="true"><rect x="4" y="3" width="22" height="16" rx="2" /><path d="M4 16l6-6 5 5 3-3 8 7" /><circle cx="20" cy="8" r="1.6" /></svg>,
    attrs: { 'data-fftool': 'image' },
    add: (at?: { x: number; y: number }) => pickPictures(at),
  }]) }];
}

/** Ask for pictures from the computer, and put them on the canvas. */
function pickPictures(at?: { x: number; y: number }) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp,image/gif'; input.multiple = true;
  input.onchange = () => { void addPictures([...(input.files ?? [])], at); };
  input.click();
}
