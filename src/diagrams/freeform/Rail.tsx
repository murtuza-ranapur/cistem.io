/**
 * The palette of a canvas, made from its kind (src/kinds). To offer a new shape, list it in the kind:
 * nothing in this file names a shape.
 */
import { newSize, type ShapeDefinition, type Size } from '../../core/model';
import { offered } from '../../core/kind';
import { catalogueFor, kindOf } from '../../kinds';
import { outlinePathData } from '../../core/outline';
import type { PaletteItem, PaletteSection } from '../../palette/types';
import { addLine, addPictures, addShape } from './actions';
import { docOf, useDoc } from '../shared';
import { boxesOf, frameAt } from './model';

/** The box a tile's picture is drawn in, at a shape's usual size, and the clear space round it. */
const TILE = { width: 120, height: 60, margin: 6 };
/**
 * The part of the canvas a tile shows: the shape at its own size, in the middle, with as much around it as makes
 * the tile's proportions. So a phone stays tall and a circle round in their pictures, and fixed parts (a corner,
 * a cylinder's rim) keep their proportion to the shape.
 */
const viewOf = ({ width, height }: Size): string => {
  const scale = Math.max(width / TILE.width, height / TILE.height);
  const across = (TILE.width + 2 * TILE.margin) * scale, down = (TILE.height + 2 * TILE.margin) * scale;
  return `${(width - across) / 2} ${(height - down) / 2} ${across} ${down}`;
};

/** The size a kind is drawn at on its tile: its own, unless it is a container, whose size is room and not a shape. */
const sizeOnTile = (definition: ShapeDefinition): Size => definition.canContain ? TILE : newSize(definition);

/** The picture on a tile: the shape's own outline drawn small, or the picture its kind gives when the outline says nothing. */
const icon = (definition: ShapeDefinition) => definition.icon
  ? <svg className="ff-ico" viewBox="0 0 30 22" aria-hidden="true"><path d={definition.icon} /></svg>
  : (
  <svg className={'ff-ico' + (definition.canContain ? ' holds' : '')} viewBox={viewOf(sizeOnTile(definition))} aria-hidden="true">
    <path d={outlinePathData({ id: 'icon', definition: definition.id, location: { x: 0, y: 0 }, size: sizeOnTile(definition), properties: { radius: 16 } }, definition)} />
  </svg>
);

type At = { x: number; y: number };
/** What a tile does when it is clicked or dragged onto the canvas. */
type Placing = Pick<PaletteItem, 'add' | 'place'>;

/** A line: it lands with its middle where it was dropped, attached to nothing. */
const asLine = (): Placing => ({
  place: { w: 160, h: 8, drop: (at: At) => addLine({ x: at.x + 80, y: at.y }) },
  add: (at?: At) => addLine(at),
});
/** A picture: clicking asks for files. It can't be dragged out, since there is nothing to show until one is picked. */
const asPicture = (): Placing => ({ add: (at?: At) => pickPictures(at) });
/** Anything else: a box of the kind's usual size. Over a frame, the frame lights up: it would land inside. */
const asBox = (definition: ShapeDefinition): Placing => {
  const { width: w, height: h } = newSize(definition);
  return {
    place: {
      w, h, drop: (at: At) => addShape(definition.id, at),
      preview: (at: At) => {
        const doc = docOf('freeform'), frame = frameAt(doc, { x: at.x + w / 2, y: at.y + h / 2 }), b = frame && boxesOf(doc).get(frame.id);
        return b ? { highlight: { box: { x: b.x, y: b.y, w: b.width, h: b.height }, label: `Into ${frame!.label ?? 'frame'}` } } : {};
      },
    },
    add: (at?: At) => addShape(definition.id, at ? { x: at.x - w / 2, y: at.y - h / 2 } : undefined),
  };
};
const placing = (definition: ShapeDefinition): Placing => definition.line ? asLine() : definition.renderer === 'image' ? asPicture() : asBox(definition);

/** One tile: what it says comes from the kind of shape, what it does from what sort of shape that is. */
const tile = (definition: ShapeDefinition): PaletteItem => ({
  key: definition.id, label: definition.name, about: definition.about, aliases: definition.aliases ?? [], icon: icon(definition),
  attrs: { 'data-fftool': definition.id },
  ...placing(definition),
});

/** The palette is the kind's categories: a heading each, and a tile for every kind of shape listed under it. */
export function usePalette(): PaletteSection[] {
  const kind = useDoc('freeform').kind, catalogue = catalogueFor({ kind });
  return offered(kindOf({ kind })).map(category => ({
    title: category.name, compact: true,
    items: category.definitions.flatMap(id => { const definition = catalogue.definitions[id]; return definition ? [tile(definition)] : []; }),
  }));
}

/** Ask for pictures from the computer, and put them on the canvas. */
function pickPictures(at?: { x: number; y: number }) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/png,image/jpeg,image/webp,image/gif'; input.multiple = true;
  input.onchange = () => { void addPictures([...(input.files ?? [])], at); };
  input.click();
}
