/** Style: a shape's own, and the canvas's. Only the fields given change; null goes back to inheriting. */
import * as z from 'zod';
import type { Style } from '../style';
import { command, target } from './command';

const changes = z.record(z.string(), z.unknown());

/** Merge changes into a sparse style: null or undefined removes a field. Returns undefined when nothing is left. */
function merged(style: Style | undefined, set: Record<string, unknown>): Style | undefined {
  const next = { ...style };
  for (const [name, value] of Object.entries(set)) { if (value === null || value === undefined) delete next[name]; else next[name] = value; }
  return Object.keys(next).length ? next : undefined;
}

export const setStyle = command({
  name: 'setStyle', about: 'shape', does: "change a shape's style",
  values: z.object({ set: changes }),
  apply(canvas, { set }, edit) {
    const shape = target(canvas, edit), next = merged(shape.style, set);
    if (next) shape.style = next; else delete shape.style;
  },
});

export const setCanvasStyle = command({
  name: 'setCanvasStyle', about: 'nothing', does: "change the canvas's style and its shapes' defaults",
  values: z.object({ set: changes }),
  apply(canvas, { set }) {
    const next = merged(canvas.style, set);
    if (next) canvas.style = next; else delete canvas.style;
  },
});
