/**
 * Where a system is drawn. A component is where it was put, and as big as its card: as wide as the user made it
 * (or as its type is), as tall as what it shows. An environment is not stored at a size: it is as big as what is
 * inside it, so it grows and shrinks as its components are moved. Connections are drawn by the system's own layer.
 */
import { oncePerObject } from '../../lib/remember';
import type { Box, Canvas, ConnectorShape, Point, Surface } from '../../core/model';
import type { DrawnEnd } from '../../core/geometry';
import type { Arranged } from '../../core/kind';
import { NODE_H, nodeWidthFor } from '../../domain/model';
import { nodeHeight } from './cardSize';
import { computeFrames } from './layout';
import type { SystemCanvas } from './convert';
import { sysOf } from './merge';

/**
 * Where a call joins the two cards it runs between, while its ends float: each on the side the other card lies
 * (level if they are further apart across than down, give or take a fifth), at the middle of the card's header,
 * so the line stays put when a card is opened. An end put on a side by hand, or a line with bends, is drawn as
 * on any canvas.
 */
export function ends(_canvas: Canvas, line: ConnectorShape, boxOf: (id: string) => Box | undefined): { start?: DrawnEnd; end?: DrawnEnd } | undefined {
  if (line.definition !== 'call' || !line.start || !line.end || line.start.surface || line.end.surface || line.bends.length) return undefined;
  const a = boxOf(line.start.shape), b = boxOf(line.end.shape);
  if (!a || !b) return undefined;
  const dx = (b.x + b.width / 2) - (a.x + a.width / 2), dy = b.y - a.y;
  const sides: [Surface, Surface] = Math.abs(dx) * 1.2 >= Math.abs(dy) ? (dx >= 0 ? ['right', 'left'] : ['left', 'right']) : (dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom']);
  const at = (box: Box, side: Surface): Point => {
    const header = Math.min(box.height, NODE_H) / 2;
    return side === 'right' ? { x: box.x + box.width, y: box.y + header } : side === 'left' ? { x: box.x, y: box.y + header } : side === 'top' ? { x: box.x + box.width / 2, y: box.y } : { x: box.x + box.width / 2, y: box.y + box.height };
  };
  return { start: { at: at(a, sides[0]), side: sides[0] }, end: { at: at(b, sides[1]), side: sides[1] } };
}

const arrangedOnce = oncePerObject(arrangeAfresh);
export function arrange(canvas: SystemCanvas): Arranged {
  return arrangedOnce(canvas);
}

function arrangeAfresh(canvas: SystemCanvas): Arranged {
  const doc = sysOf(canvas), boxes = new Map<string, Box>();
  for (const n of doc.nodes) boxes.set(n.id, { x: n.x, y: n.y, width: nodeWidthFor(n, doc.detail?.[n.id]), height: nodeHeight(n, doc.detail?.[n.id]) });
  for (const [id, f] of Object.entries(computeFrames(doc))) boxes.set(id, { x: f.x, y: f.y, width: f.w, height: f.h });
  let right = 0, bottom = 0;
  for (const b of boxes.values()) { right = Math.max(right, b.x + b.width); bottom = Math.max(bottom, b.y + b.height); }
  const made: Arranged = { boxes, lines: new Map(), size: { width: right, height: bottom } };
  return made;
}
