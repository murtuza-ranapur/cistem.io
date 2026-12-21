/**
 * What a system canvas takes from the clipboard when it is not shapes: a whole system file, or a selection
 * copied from a version of the app before shapes were what is copied (readable JSON marked
 * `"cistem-clipboard": 1`). Either is read as shapes and pasted as any shapes are, by the canvas screen.
 */
import { CLIP } from '../../core/clipboard';
import type { Shape } from '../../core/model';
import { readAny } from '../../domain/document';
import type { Node } from '../../domain/model';
import type { Point } from '../../store/viewport';
import { paste as pasteShapes } from '../freeform/actions';

const MARK = 'cistem-clipboard';

/** The shapes in clipboard text that is a system file or an old selection. Sanitised by the file reader. */
function shapesIn(text: string): Shape[] | null {
  let j: any;
  try { j = JSON.parse(text); } catch { return null; }
  // environments the copied items were in (the reader drops references to ones not in the copy)
  const homes: Record<string, string> = {};
  let file: unknown = null;
  if (j && j[MARK] === 1 && j.kind === 'system') {
    const nodes = Array.isArray(j.nodes) ? j.nodes : [], containers = Array.isArray(j.containers) ? j.containers : [];
    for (const n of nodes) if (n && typeof n.id === 'string' && typeof n.container === 'string') homes[n.id] = n.container;
    for (const c of containers) if (c && typeof c.id === 'string' && typeof c.parent === 'string') homes[c.id] = c.parent;
    file = { version: 4, kind: 'system', meta: { title: '' }, model: { nodes, edges: j.edges ?? [], containers, links: j.links ?? [] }, layout: { positions: Object.fromEntries(nodes.map((n: Node) => [n?.id, { x: n?.x, y: n?.y }])), frames: j.frames ?? {} } };
  } else if (j && j.kind === 'system' && j.model) file = j;
  if (!file) return null;
  try {
    const l = readAny(file);
    if (l.kind !== 'system') return null;
    // a copy keeps the environment it was in when that one is still on the canvas it is pasted on
    return l.doc.shapes.map(s => s.parent === undefined && homes[s.id] ? { ...s, parent: homes[s.id] } : s);
  } catch { return null; }
}

export function paste(text: string, at: Point | null, repeat: number): boolean {
  const shapes = shapesIn(text);
  return !!shapes?.length && pasteShapes(JSON.stringify({ [CLIP]: 2, kind: 'system', shapes }), at, repeat);
}
