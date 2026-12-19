/** Lines: drawing one, moving its ends, bending it. */
import * as z from 'zod';
import type { ConnectorShape } from '../model';
import { connection, point } from '../schema';
import { command, line, Refused, setEnd } from './command';

const lineEnd = z.union([connection, point]);
const which = z.enum(['start', 'end']);

/** Draw a line. Each end is given either a connection or a place. */
export const connect = command({
  name: 'connect', about: 'new shape', does: 'draw a line',
  values: z.object({ definition: z.string(), start: lineEnd.optional(), end: lineEnd.optional(), bends: z.array(point).optional(), label: z.string().optional() }),
  apply(canvas, v, edit) {
    if (!edit.shapeId) throw new Refused('a new line needs an id');
    const line: ConnectorShape = { id: edit.shapeId, definition: v.definition, location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, bends: (v.bends ?? []).map(p => ({ ...p })), ...(v.label !== undefined && { label: v.label }) };
    setEnd(line, 'start', v.start); setEnd(line, 'end', v.end);
    canvas.shapes.push(line);
  },
});

/** Attach one end of a line to a shape, or free it at a place. */
export const setLineEnd = command({
  name: 'setEnd', about: 'shape', does: 'attach or free one end of a line',
  values: z.object({ which, to: lineEnd }),
  apply(canvas, { which, to }, edit) { setEnd(line(canvas, edit), which, to); },
});

export const setBends = command({
  name: 'setBends', about: 'shape', does: 'bend a line',
  values: z.object({ bends: z.array(point) }),
  apply(canvas, { bends }, edit) { line(canvas, edit).bends = bends.map(p => ({ ...p })); },
});

/** Change the text at one end of a line. Empty text removes it. */
export const setEndLabel = command({
  name: 'setEndLabel', about: 'shape', does: 'change the text at one end of a line',
  values: z.object({ which: z.enum(['start', 'end']), label: z.string() }),
  apply(canvas, { which, label }, edit) {
    const l = line(canvas, edit), field = which === 'start' ? 'startLabel' : 'endLabel';
    if (label === '') delete l[field]; else l[field] = label;
  },
});
