/**
 * Diagrams for the benchmarks: made up, but shaped like real ones, and the same every run.
 * About 70% boxes of every kind, 25% lines joining neighbours, and frames that each hold about ten shapes.
 */
import type { Canvas, Shape } from '../src/core/model';
import { FORMAT_VERSION, FREEFORM } from '../src/core/model';

const KINDS = ['rectangle', 'rounded-box', 'ellipse', 'diamond', 'hexagon', 'cylinder', 'document', 'block-arrow', 'text', 'sticky'];

/** A canvas of about `n` shapes. `only` puts in boxes of just that kind (and no lines or frames). */
export function canvasOf(n: number, only?: string): Canvas {
  const shapes: Shape[] = [];
  const cols = Math.ceil(Math.sqrt(n)), gap = 180;
  let frame: string | undefined, inFrame = 0, boxes = 0;
  for (let i = 0; shapes.length < n; i++) {
    const x = (i % cols) * gap, y = Math.floor(i / cols) * 120;
    if (!only && i % 40 === 0) {                                   // a frame round the next ten boxes
      frame = 'f' + i; inFrame = 0;
      shapes.push({ id: frame, definition: 'frame', location: { x: x - 20, y: y - 40 }, size: { width: 10 * gap, height: 110 }, label: 'Frame ' + i });
    }
    const id = 's' + i, kind = only ?? KINDS[i % KINDS.length];
    shapes.push({ id, definition: kind, location: { x, y }, size: { width: 120, height: 60 }, label: kind === 'text' ? 'Some words' : 'Shape ' + i,
      ...(frame && inFrame++ < 10 && { parent: frame }), ...(i % 7 === 0 && { style: { fillColor: 'blue', bold: true } }) });
    boxes++;
    // a line from the previous connectable box to this one, for about a quarter of all shapes
    const prev = shapes.slice(0, -1).reverse().find(s => s.definition !== 'frame' && s.definition !== 'sticky' && s.definition !== 'arrow');
    if (!only && prev && kind !== 'sticky' && i % 3 === 0 && shapes.length < n) {
      shapes.push({ id: 'l' + i, definition: 'arrow', location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, bends: [],
        start: { shape: prev.id, surface: 'right', position: 0.5 }, end: { shape: id, surface: 'left', position: 0.5 }, ...(i % 2 === 0 && { label: 'calls' }) } as Shape);
    }
  }
  void boxes;
  return { id: 'bench-' + n + (only ?? ''), formatVersion: FORMAT_VERSION, kind: FREEFORM, shapes };
}

/** The same canvas as a file the app can import. */
export const fileOf = (canvas: Canvas, title: string) => ({ version: 4, kind: 'freeform', meta: { title }, layout: {}, model: canvas });
