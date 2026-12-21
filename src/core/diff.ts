/**
 * One shape made into another by edits.
 *
 * A tool that works out what a shape should be (a panel that changed one field of a component, a layout that
 * placed it) says so to the core as edits, like every other change: each is checked by the kind's rules and is
 * part of an undo step. `editsBetween(before, after)` is those edits: the fewest that turn `before` into `after`.
 * The two are the same shape (same id, same definition); what a shape is cannot be edited, only what it holds.
 */
import { attach, bend, clearProperty, free, move, putInside, resize, setEndLabel, setLabel, setLogo, setNotes, setProperty, setStyle, takeOut, Refused, type Edit } from './edits';
import { isLine, type ConnectorShape, type Shape } from './model';


const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function editsBetween(before: Shape, after: Shape): Edit[] {
  if (before === after) return [];
  if (before.id !== after.id || before.definition !== after.definition) throw new Refused(`"${before.id}" cannot be made into another shape`);
  const id = before.id, edits: Edit[] = [];
  if ((before.label ?? '') !== (after.label ?? '')) edits.push(setLabel(id, after.label ?? ''));
  if ((before.notes ?? '') !== (after.notes ?? '')) edits.push(setNotes(id, after.notes ?? ''));
  if ((before.logo ?? null) !== (after.logo ?? null)) edits.push(setLogo(id, after.logo ?? null));
  if ((before.parent ?? null) !== (after.parent ?? null)) edits.push(after.parent ? putInside(id, after.parent) : takeOut(id));
  const resized = before.size.width !== after.size.width || before.size.height !== after.size.height;
  const dx = after.location.x - before.location.x, dy = after.location.y - before.location.y;
  // resizing can say where the shape ends up; a shape that only moved is moved, as when it is dragged out of a
  // group: what is inside it comes along, and a line between two moved shapes keeps its bends
  if (resized) edits.push(resize(id, after.size.width, after.size.height, dx || dy ? after.location : undefined));
  else if (dx || dy) edits.push(move(id, dx, dy, true));
  const was = before.properties ?? {}, now = after.properties ?? {};
  for (const name of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (same(was[name], now[name])) continue;
    edits.push(now[name] === undefined || now[name] === null ? clearProperty(id, name) : setProperty(id, name, now[name]));
  }
  const looked = before.style ?? {}, looks = after.style ?? {}, set: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(looked), ...Object.keys(looks)])) {
    const a = (looked as Record<string, unknown>)[key], b = (looks as Record<string, unknown>)[key];
    if (!same(a, b)) set[key] = b ?? null;
  }
  if (Object.keys(set).length) edits.push(setStyle(id, set));
  if (isLine(before) && isLine(after)) edits.push(...lineEdits(before, after));
  return edits;
}

function lineEdits(before: ConnectorShape, after: ConnectorShape): Edit[] {
  const id = before.id, edits: Edit[] = [];
  for (const which of ['start', 'end'] as const) {
    const at = which === 'start' ? 'startLocation' : 'endLocation';
    if (same(before[which], after[which]) && same(before[at], after[at])) continue;
    const to = after[which], point = after[at];
    if (to) edits.push(attach(id, which, to));
    else if (point) edits.push(free(id, which, point));
    else throw new Refused(`the ${which} of "${id}" is neither on a shape nor at a point`);
  }
  for (const which of ['start', 'end'] as const) {
    const label = which === 'start' ? 'startLabel' : 'endLabel';
    if ((before[label] ?? '') !== (after[label] ?? '')) edits.push(setEndLabel(id, which, after[label] ?? ''));
  }
  if (!same(before.bends, after.bends)) edits.push(bend(id, after.bends));
  return edits;
}
