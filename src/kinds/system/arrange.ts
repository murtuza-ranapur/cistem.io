/**
 * Where a system is drawn. A component is where it was put, and as big as its card: as wide as the user made it
 * (or as its type is), as tall as what it shows. An environment is not stored at a size: it is as big as what is
 * inside it, so it grows and shrinks as its components are moved. Connections are drawn by the system's own layer.
 */
import type { Box } from '../../core/model';
import type { Arranged } from '../../core/kind';
import { nodeHeight, nodeWidthFor } from '../../domain/model';
import { computeFrames } from '../../domain/frames';
import type { SystemCanvas } from './convert';
import { sysOf } from './merge';

const arranged = new WeakMap<object, Arranged>();
export function arrange(canvas: SystemCanvas): Arranged {
  const known = arranged.get(canvas);
  if (known) return known;
  const doc = sysOf(canvas), boxes = new Map<string, Box>();
  for (const n of doc.nodes) boxes.set(n.id, { x: n.x, y: n.y, width: nodeWidthFor(n, doc.detail?.[n.id]), height: nodeHeight(n, doc.detail?.[n.id]) });
  for (const [id, f] of Object.entries(computeFrames(doc))) boxes.set(id, { x: f.x, y: f.y, width: f.w, height: f.h });
  let right = 0, bottom = 0;
  for (const b of boxes.values()) { right = Math.max(right, b.x + b.width); bottom = Math.max(bottom, b.y + b.height); }
  const made: Arranged = { boxes, lines: new Map(), size: { width: right, height: bottom } };
  arranged.set(canvas, made);
  return made;
}
