/** Where a system's environments are drawn: each is as big as what is inside it. Pure: how tall a card is, it is told. */
import { FRAME_HEAD, FRAME_PAD, ancestry, nodeWidthFor, type Detail, type Doc, type Frame, type Node } from './model';

/** How tall a component's card is. What a card shows is its kind's to say, so what lays cards out is given this. */
export type CardHeight = (n: Node, detail: Detail | undefined) => number;

type Point = { x: number; y: number };

/**
 * Frames always fit their members (nodes and child frames) with padding; a stored frame is used only for an
 * empty environment, so it has somewhere to be. `pinned` holds positions to use instead of the nodes' own
 * (while dragging nodes, frames fit where they started, so a frame doesn't chase the node pulled out of it).
 */
export function computeFrames(doc: Doc, heightOf: CardHeight, pinned?: Record<string, Point> | null): Record<string, Frame> {
  const out: Record<string, Frame> = {};
  const px = (n: Node) => pinned?.[n.id]?.x ?? n.x, py = (n: Node) => pinned?.[n.id]?.y ?? n.y;
  const depth = (id: string) => ancestry(doc, id).length;
  for (const c of [...doc.containers].sort((a, b) => depth(b.id) - depth(a.id))) {   // deepest first
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of doc.nodes) if ((n.container ?? null) === c.id) {
      x0 = Math.min(x0, px(n)); y0 = Math.min(y0, py(n)); x1 = Math.max(x1, px(n) + nodeWidthFor(n, doc.detail?.[n.id])); y1 = Math.max(y1, py(n) + heightOf(n, doc.detail?.[n.id]));
    }
    for (const k of doc.containers) if ((k.parent ?? null) === c.id && out[k.id]) {
      const f = out[k.id]; x0 = Math.min(x0, f.x); y0 = Math.min(y0, f.y); x1 = Math.max(x1, f.x + f.w); y1 = Math.max(y1, f.y + f.h);
    }
    if (x0 === Infinity) { const st = doc.frames[c.id]; out[c.id] = st ? { ...st } : { x: 40, y: 40, w: 260, h: 140 }; continue; }
    out[c.id] = { x: x0 - FRAME_PAD, y: y0 - FRAME_PAD - FRAME_HEAD, w: x1 - x0 + FRAME_PAD * 2, h: y1 - y0 + FRAME_PAD * 2 + FRAME_HEAD };
  }
  return out;
}
