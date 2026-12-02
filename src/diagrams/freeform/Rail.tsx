/** The free-form palette: one tile per plain shape. Each tile's picture is the shape's own outline, drawn small. */
import type { ShapeDefinition } from '../../core/model';
import { outlinePathData } from '../../core/outline';
import { catalogue } from '../../domain/freeform';
import type { PaletteSection } from '../../palette/types';
import { addShape } from './actions';

/** What the palette offers, in order. Sticky notes are already on every canvas; lines arrive with the next slice. */
const OFFERED: { id: string; about: string; aliases?: string[] }[] = [
  { id: 'rectangle', about: 'A plain box', aliases: ['box', 'square', 'process'] },
  { id: 'rounded-box', about: 'A box with round corners', aliases: ['rounded', 'start', 'end', 'terminator'] },
  { id: 'ellipse', about: 'A circle or oval', aliases: ['circle', 'oval', 'state'] },
  { id: 'diamond', about: 'A decision', aliases: ['decision', 'choice', 'rhombus'] },
  { id: 'hexagon', about: 'A six-sided shape', aliases: ['preparation'] },
  { id: 'cylinder', about: 'A store of data', aliases: ['database', 'db', 'storage', 'disk'] },
  { id: 'document', about: 'A page', aliases: ['page', 'file', 'report'] },
  { id: 'frame', about: 'A frame that holds other shapes', aliases: ['group', 'container', 'boundary', 'zone'] },
];

/** Drawn at a shape's usual size and scaled down, so fixed parts (a corner, a cylinder's rim) keep their proportion. */
const icon = (definition: ShapeDefinition) => (
  <svg className={'ff-ico' + (definition.canContain ? ' holds' : '')} viewBox="-6 -6 132 72" aria-hidden="true">
    <path d={outlinePathData({ id: 'icon', definition: definition.id, location: { x: 0, y: 0 }, size: { width: 120, height: 60 }, properties: { radius: 16 } }, definition)} />
  </svg>
);

export function usePalette(): PaletteSection[] {
  return [{ title: 'Shapes', compact: true, items: OFFERED.flatMap(o => {
    const definition = catalogue.definitions[o.id]; if (!definition) return [];
    const size = definition.canContain ? { w: 320, h: 200 } : { w: 120, h: 60 };
    return [{
      key: o.id, label: definition.name, about: o.about, aliases: o.aliases ?? [], icon: icon(definition),
      attrs: { 'data-fftool': o.id },
      place: { ...size, drop: (at: { x: number; y: number }) => addShape(o.id, at) },
      add: (at?: { x: number; y: number }) => addShape(o.id, at ? { x: at.x - size.w / 2, y: at.y - size.h / 2 } : undefined),
    }];
  }) }];
}
