/**
 * How the app sees a free-form canvas: where each shape is drawn, and how big its label is.
 * Everything here is worked out from the document; nothing is stored.
 */
import { drawnBoxes, type Measurer } from '../../core/box';
import type { Box as DrawnBox, Shape } from '../../core/model';
import { catalogue, type FreeDoc } from '../../domain/freeform';
import type { Box } from '../../store/viewport';

export const GRID = 8;
export const snap = (v: number) => Math.round(v / GRID) * GRID;
export const LABEL_FONT = '500 13px "IBM Plex Sans", system-ui, sans-serif';
const LINE_HEIGHT = 18;

let pen: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
/** The core cannot measure text; the browser can. A label is one line for now. */
export const measureLabel: Measurer = shape => {
  if (!shape.label) return { width: 0, height: 0 };
  let width = widths.get(shape.label);
  if (width === undefined) {
    if (pen === undefined) { pen = document.createElement('canvas').getContext('2d'); if (pen) pen.font = LABEL_FONT; }
    width = Math.ceil(pen ? pen.measureText(shape.label).width : shape.label.length * 7.5);
    if (widths.size > 2000) widths.clear();
    widths.set(shape.label, width);
  }
  return { width, height: LINE_HEIGHT };
};

export const boxesOf = (doc: FreeDoc): Map<string, DrawnBox> => drawnBoxes(doc, catalogue, measureLabel);
export const definitionOf = (shape: Shape) => catalogue.definitions[shape.definition];
export const findShape = (doc: FreeDoc, id: string) => doc.shapes.find(s => s.id === id);

const asBox = (b: DrawnBox): Box => ({ x: b.x, y: b.y, w: b.width, h: b.height });
export const boxOfShape = (doc: FreeDoc, id: string): Box | null => { const b = boxesOf(doc).get(id); return b ? asBox(b) : null; };
/** The box around everything drawn. */
export function freeBounds(doc: FreeDoc): Box | null {
  const all = [...boxesOf(doc).values()];
  if (!all.length) return null;
  const x = Math.min(...all.map(b => b.x)), y = Math.min(...all.map(b => b.y));
  return { x, y, w: Math.max(...all.map(b => b.x + b.width)) - x, h: Math.max(...all.map(b => b.y + b.height)) - y };
}
