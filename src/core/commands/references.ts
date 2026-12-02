/** A shape that stands for another one, in this canvas or another. */
import * as z from 'zod';
import { reference } from '../schema';
import { command, Refused, target } from './command';

/** Point a shape at another one. Its own label, logo and properties are kept but not shown while it does. */
export const setReference = command({
  name: 'setReference', about: 'shape', does: 'make a shape stand for another',
  values: z.object({ reference }),
  apply(canvas, { reference: r }, edit) {
    target(canvas, edit).reference = { canvasId: r.canvasId, shapeId: r.shapeId, ...(r.lastSeen && { lastSeen: r.lastSeen }) };
  },
});

/**
 * Stop standing for another shape. The shape keeps what it last saw: the label and logo always, and the
 * properties when it is the same kind of shape as its target (another kind's properties would not fit it).
 */
export const unlink = command({
  name: 'unlink', about: 'shape', does: 'stop a shape standing for another',
  values: z.object({ keepLogo: z.boolean().optional() }),
  apply(canvas, { keepLogo }, edit) {
    const shape = target(canvas, edit), last = shape.reference?.lastSeen;
    if (!shape.reference) throw new Refused(`"${shape.id}" does not stand for another shape`);
    delete shape.reference;
    if (!last) return;
    if (last.label !== undefined) shape.label = last.label; else delete shape.label;
    if (keepLogo && last.logo !== undefined) shape.logo = last.logo;
    if (last.definition === shape.definition) { if (last.properties) shape.properties = { ...last.properties }; else delete shape.properties; }
  },
});
