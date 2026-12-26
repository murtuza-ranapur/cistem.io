/**
 * A system canvas read as components, connections, environments and links (`sysOf`): what the load engine, the
 * layout and the screen's drawing read. The app does not write through it: its tools say edits to the core.
 *
 * `withSystem` is the other way, and only the server uses it: its MCP tools still change a system as components
 * and connections, and what they leave is merged back into the canvas it came from. Everything on the canvas
 * that is not part of the system (text, a plain frame) is left as it was.
 */
import { oncePerObject } from '../../lib/remember';
import { isLine, type ConnectorShape, type Shape } from '../../core/model';
import { adapterFor } from '../../core/kind';
import type { Doc } from '../../domain/model';
import { system } from './index';
import { toCanvas, toDoc, type SystemCanvas } from './convert';

/** Whether a shape is part of the system (a component, a connection, an environment, a link), not a plain shape. */
export const ofTheSystem = (s: Shape) => adapterFor(system, s.definition)?.behaviour !== undefined;

const readOnce = oncePerObject((canvas: SystemCanvas) => toDoc(canvas));
/** The system a canvas holds. The same canvas gives the same object, so nothing is worked out twice. */
export function sysOf(canvas: SystemCanvas): Doc {
  return readOnce(canvas);
}
/** The style fields the system itself reads and writes; any other a shape has (set from the style bar) is kept as it is. */
const OWN_STYLE = new Set(['fillColor', 'fillMode', 'lineDash', 'lineColor', 'lineWidth', 'startMarker', 'endMarker']);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The canvas with its system made to match `doc`. Only what the system holds changes: a shape keeps what the canvas
 * knows about it and the system does not (its group, the plain frame it is in, its other styles, its place in the
 * drawing order), plain shapes are left as they are, and a shape that comes out the same is the same object.
 */
export function withSystem<C extends SystemCanvas>(canvas: C, doc: Doc): C {
  const before = new Map(canvas.shapes.map(s => [s.id, s])), fresh = toCanvas(doc, canvas.id).shapes;
  const environmentOf = (id: string | undefined): string | undefined => {
    for (let up = id ? before.get(id) : undefined, n = 0; up && n < 64; up = up.parent ? before.get(up.parent) : undefined, n++) if (ofTheSystem(up) && !isLine(up) && adapterFor(system, up.definition)?.behaviour && 'bounds' in adapterFor(system, up.definition)!.behaviour!) return up.id;
    return undefined;
  };
  const merged = fresh.map(f => {
    const was = before.get(f.id);
    if (!was) return f;
    const next: Shape = { ...f };
    if (was.groupId !== undefined) next.groupId = was.groupId;
    // still in the same environment: it stays in whatever plain frame it was in there
    if (was.parent !== undefined && was.parent !== f.parent && !ofTheSystem(before.get(was.parent) ?? f) && environmentOf(was.parent) === f.parent) next.parent = was.parent;
    const others = Object.fromEntries(Object.entries(was.style ?? {}).filter(([k]) => !OWN_STYLE.has(k)));
    if (Object.keys(others).length) next.style = { ...others, ...f.style };
    // a card's height is worked out, not stored: whatever the canvas holds for it stays
    if (!isLine(f) && f.size.height === 0 && was.size.height) next.size = { ...f.size, height: was.size.height };
    return same(next, was) ? was : next;
  });
  const now = new Map(merged.map(s => [s.id, s]));
  // plain shapes stay; one that was in, or attached to, a part that is gone is let go of it
  const kept = (s: Shape): Shape => {
    let out = s;
    if (s.parent !== undefined && !now.has(s.parent) && before.get(s.parent) && ofTheSystem(before.get(s.parent)!)) { const { parent: _gone, ...rest } = out; out = rest as Shape; }
    if (isLine(out)) for (const which of ['start', 'end'] as const) {
      const line = out as ConnectorShape, to = line[which];
      if (!to || now.has(to.shape) || !before.get(to.shape) || !ofTheSystem(before.get(to.shape)!)) continue;
      const at = before.get(to.shape)!.location, { [which]: _gone, ...rest } = line;
      out = { ...rest, [`${which}Location`]: { x: at.x, y: at.y } } as Shape;
    }
    return out;
  };
  const added = merged.filter(s => !before.has(s.id));
  let shapes: Shape[];
  if (added.some(s => !isLine(s) && 'bounds' in (adapterFor(system, s.definition)?.behaviour ?? {}))) {
    // a new environment goes before what is inside it: list the system afresh (plain shapes first, plain lines last)
    const others = canvas.shapes.filter(s => !ofTheSystem(s)).map(kept);
    shapes = [...others.filter(s => !isLine(s)), ...merged, ...others.filter(isLine)];
  } else {
    // everything stays where it is in the drawing order; what is new goes on top
    shapes = [...canvas.shapes.flatMap(s => (ofTheSystem(s) ? (now.has(s.id) ? [now.get(s.id)!] : []) : [kept(s)])), ...added];
  }
  const { notes: _notes, ...rest } = canvas;
  const unchanged = shapes.length === canvas.shapes.length && shapes.every((s, i) => s === canvas.shapes[i]);
  return { ...rest, shapes: unchanged ? canvas.shapes : shapes, ...(doc.notes?.length && { notes: doc.notes }) } as C;
}
