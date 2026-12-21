/** Placing, moving, sizing, stacking and deleting shapes. */
import * as z from 'zod';
import type { Canvas, Point, Shape } from '../model';
import { insideOf, isLine, movesWith, shapeById, shapeIndex } from '../model';
import { endPoint } from '../geometry';
import { point, size } from '../schema';
import { before, command, Refused, target } from './command';

export const add = command({
  name: 'add', about: 'new shape', does: 'place a new shape',
  values: z.object({ definition: z.string(), location: point, size: size.optional(), label: z.string().optional(), parent: z.string().optional(), properties: z.record(z.string(), z.unknown()).optional() }),
  apply(canvas, v, edit) {
    if (!edit.shapeId) throw new Refused('a new shape needs an id');
    canvas.shapes.push({
      id: edit.shapeId, definition: v.definition, location: { ...v.location }, size: v.size ? { ...v.size } : { width: 120, height: 60 },
      ...(v.label !== undefined && { label: v.label }), ...(v.parent !== undefined && { parent: v.parent }), ...(v.properties !== undefined && { properties: { ...v.properties } }),
    });
  },
});

export const move = command({
  name: 'move', about: 'shape', does: 'move a shape, with its group and what is inside it',
  // `alone`: just this shape (and what is inside it), not the rest of its group: a member picked out of a group
  values: z.object({ dx: z.number(), dy: z.number(), alone: z.boolean().optional() }),
  apply(canvas, by, edit) {
    // Every location is measured from the canvas, so what is inside a moved shape has to move with it.
    // What moves is worked out from the canvas as it was; only the shapes that move are touched in the draft.
    const was = before(canvas), shape = target(canvas, edit), at = shapeIndex(was).position;
    const shift = (p: Point): Point => ({ x: p.x + by.dx, y: p.y + by.dy });
    const moved = new Set((by.alone ? [shape, ...insideOf(was, shape.id)] : movesWith(was, shape.id)).map(s => s.id));
    const draft = (id: string) => canvas.shapes[at.get(id)!];
    for (const id of moved) { const s = draft(id); if (!isLine(s)) s.location = shift(s.location); }
    was.shapes.forEach((l, i) => {
      if (!isLine(l)) return;
      // A line that is moved takes its free ends and bends along; its attached ends stay on their shapes.
      // A line that is not moved, but whose two shapes both are, keeps its shape: its bends go with them.
      const carried = l.start !== undefined && l.end !== undefined && moved.has(l.start.shape) && moved.has(l.end.shape);
      if (!moved.has(l.id) && !carried) return;
      const s = canvas.shapes[i] as typeof l;
      if (l.bends.length) s.bends = l.bends.map(shift);
      if (moved.has(l.id)) {
        if (l.startLocation) s.startLocation = shift(l.startLocation);
        if (l.endLocation) s.endLocation = shift(l.endLocation);
      }
    });
  },
});

/**
 * Change a shape's size. Given `x` and `y` too, it also says where the shape now starts: resizing from the left
 * or top edge keeps the opposite edge still. Unlike a move, nothing else goes with it.
 */
export const resize = command({
  name: 'resize', about: 'shape', does: 'resize a shape',
  values: z.object({ width: z.number(), height: z.number(), x: z.number().optional(), y: z.number().optional() }),
  apply(canvas, to, edit) {
    const shape = target(canvas, edit);
    shape.size = { width: to.width, height: to.height };
    if (to.x !== undefined && to.y !== undefined) shape.location = { x: to.x, y: to.y };
  },
});

/** Put a shape inside a container, or (parent: null) take it out. It stays where it is on the canvas. */
export const setParent = command({
  name: 'setParent', about: 'shape', does: 'put a shape inside another, or take it out',
  values: z.object({ parent: z.string().nullable() }),
  apply(canvas, { parent }, edit) {
    const shape = target(canvas, edit);
    if (parent === null) { delete shape.parent; return; }
    shape.parent = parent;
    // A shape that was behind its new container comes forward (with what is inside it), or it would be hidden.
    const order = canvas.shapes.map(s => s.id);
    if (order.indexOf(shape.id) < order.indexOf(parent)) restack(canvas, shape.id, 'front');
  },
});

/**
 * Put whole shapes on the canvas: copies being pasted. They are given complete (see `copies` in ../clipboard.ts),
 * so nothing here decides what a copy is like. Where in the list they go, when the list is an order that means
 * something (a sequence's steps, what is drawn behind what): `after` a shape and everything inside it, or just
 * `before` a shape; without either, on top.
 */
export const insert = command({
  name: 'insert', about: 'nothing', does: 'put copied shapes on the canvas',
  values: z.object({ shapes: z.array(z.looseObject({ id: z.string(), definition: z.string() })), after: z.string().optional(), before: z.string().optional() }),
  apply(canvas, { shapes, after, before }) {
    const taken = new Set(canvas.shapes.map(s => s.id));
    for (const s of shapes) { if (taken.has(s.id)) throw new Refused(`there is already a shape called "${s.id}"`); taken.add(s.id); }
    const made = shapes.map(s => structuredClone(s) as unknown as Shape);
    if (after !== undefined && before !== undefined) throw new Refused('shapes go after one shape or before another, not both');
    if (before !== undefined) {
      const at = canvas.shapes.findIndex(s => s.id === before);
      if (at < 0) throw new Refused(`there is no shape called "${before}"`);
      canvas.shapes.splice(at, 0, ...made);
      return;
    }
    if (after === undefined) { canvas.shapes.push(...made); return; }
    // after `after` and everything inside it
    const at = canvas.shapes.findIndex(s => s.id === after);
    if (at < 0) throw new Refused(`there is no shape called "${after}"`);
    const inside = new Set(insideOf(canvas, after).map(s => s.id));
    let last = at;
    canvas.shapes.forEach((s, i) => { if (inside.has(s.id)) last = Math.max(last, i); });
    canvas.shapes.splice(last + 1, 0, ...made);
  },
});

/**
 * Put a shape somewhere else in the list, when the list is an order that means something (a sequence's steps):
 * just `before` a shape, or `after` a shape and everything inside it. What is inside the moved shape comes along,
 * in its own order.
 */
export const place = command({
  name: 'place', about: 'shape', does: 'put a shape before or after another in the order',
  values: z.object({ before: z.string().optional(), after: z.string().optional() }),
  apply(canvas, { before, after }, edit) {
    const shape = target(canvas, edit);
    if ((before === undefined) === (after === undefined)) throw new Refused('a shape goes before one shape or after another: say which');
    const by = (before ?? after)!;
    const block = new Set([shape.id, ...insideOf(canvas, shape.id).map(s => s.id)]);
    if (by === shape.id) throw new Refused(`"${shape.id}" cannot go before or after itself`);
    if (block.has(by)) throw new Refused(`"${by}" is inside "${shape.id}"`);
    const moving = canvas.shapes.filter(s => block.has(s.id)), rest = canvas.shapes.filter(s => !block.has(s.id));
    let at = rest.findIndex(s => s.id === by);
    if (at < 0) throw new Refused(`there is no shape called "${by}"`);
    if (after !== undefined) {
      const inside = new Set(insideOf(canvas, after).map(s => s.id));
      rest.forEach((s, i) => { if (inside.has(s.id)) at = Math.max(at, i); });
      at += 1;
    }
    const next = [...rest.slice(0, at), ...moving, ...rest.slice(at)];
    if (next.some((s, i) => s !== canvas.shapes[i])) canvas.shapes = next;      // already there: leave the canvas untouched
  },
});

export const layers = ['front', 'back', 'forward', 'backward'] as const;
export type Layer = typeof layers[number];

/** Change where a shape sits in the drawing order. What is inside it comes along, keeping its own order. */
export const reorder = command({
  name: 'reorder', about: 'shape', does: 'bring a shape forward or send it back',
  values: z.object({ to: z.enum(layers) }),
  apply(canvas, { to }, edit) { restack(canvas, target(canvas, edit).id, to); },
});

export const remove = command({
  name: 'delete', about: 'shape', does: 'delete a shape',
  values: z.object({ withContents: z.boolean().optional() }),
  apply(canvas, { withContents }, edit) {
    const shape = target(canvas, edit);
    const gone = new Set<Shape>([shape, ...(withContents ? insideOf(canvas, shape.id) : [])]);
    // A line that was attached to something deleted: it is deleted when that was its last attachment. Otherwise
    // it stays, and the freed end keeps the place where it touched the shape.
    for (const line of canvas.shapes) {
      if (!isLine(line) || gone.has(line)) continue;
      const freed = (['start', 'end'] as const).filter(which => { const c = line[which]; return c !== undefined && [...gone].some(g => g.id === c.shape); });
      if (!freed.length) continue;
      const places = freed.map(which => endPoint(canvas, line, which));
      freed.forEach((which, i) => { delete line[which]; line[`${which}Location`] = places[i]; });
      if (!line.start && !line.end) gone.add(line);
    }
    // What was inside a deleted container (and was not asked to go too) stays and moves up one level.
    for (const s of canvas.shapes) if (!gone.has(s) && s.parent === shape.id) { if (shape.parent === undefined) delete s.parent; else s.parent = shape.parent; }
    canvas.shapes = canvas.shapes.filter(s => !gone.has(s));
  },
});

/**
 * The list of shapes is the drawing order: the last one is on top. A shape moves through it as one block with
 * everything inside it, and never goes behind the container it is inside: "to the back" stops just above it.
 */
function restack(canvas: Canvas, id: string, to: Layer): void {
  const shape = shapeById(canvas, id)!;
  const block = new Set([shape, ...insideOf(canvas, id)]);
  const moving = canvas.shapes.filter(s => block.has(s)), rest = canvas.shapes.filter(s => !block.has(s));
  // where the block sits among the others now: after `at` of them
  const at = canvas.shapes.slice(0, canvas.shapes.indexOf(moving[0])).filter(s => !block.has(s)).length;
  const floor = shape.parent === undefined ? 0 : rest.findIndex(s => s.id === shape.parent) + 1;
  const index = { front: rest.length, back: floor, forward: Math.min(at + 1, rest.length), backward: Math.max(at - 1, floor) }[to];
  const next = [...rest.slice(0, index), ...moving, ...rest.slice(index)];
  if (next.some((s, i) => s !== canvas.shapes[i])) canvas.shapes = next;      // already there: leave the canvas untouched
}
