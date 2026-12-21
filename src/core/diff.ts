/**
 * Shapes made into other shapes by edits.
 *
 * A tool that works out what a shape should be (a panel that changed one field of a component, a layout that
 * placed it) says so to the core as edits, like every other change: each is checked by the kind's rules and is
 * part of an undo step. `editsBetween(before, after)` is those edits: the fewest that turn `before` into `after`.
 * The two are the same shape (same id, same definition); what a shape is cannot be edited, only what it holds.
 *
 * `editsToMake(canvas, before, after)` is the same for a whole list: some of a canvas's shapes, in an order that
 * means something, made into another list (a sequence whose text was retyped).
 */
import { produce } from 'immer';
import { applyEdit, attach, bend, clearProperty, free, insert, move, place, putInside, remove, resize, setEndLabel, setLabel, setLogo, setNotes, setProperty, setStyle, takeOut, Refused, type Edit } from './edits';
import { insideOf, isLine, type Canvas, type ConnectorShape, type Shape } from './model';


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

/**
 * Some of a canvas's shapes made into a list of shapes, said as edits. `before` is those shapes as they are read
 * now and `after` is what they should be, each in its order. A shape in both is edited where it differs; one only
 * in `after` is put on the canvas; one only in `before` is deleted; and the list is put in the order of `after`,
 * moving as few shapes as that takes. Every other shape of the canvas is left as it is.
 *
 * Each edit leaves the canvas whole (a shape is never listed before the shape it is inside), because each is
 * checked by the rules as it is applied.
 */
export function editsToMake(canvas: Canvas, before: Shape[], after: Shape[]): Edit[] {
  let work = canvas;
  const edits: Edit[] = [];
  const say = (...more: Edit[]) => { for (const edit of more) { work = produce(work, draft => applyEdit(draft, edit)); edits.push(edit); } };
  const position = () => new Map(work.shapes.map((s, i) => [s.id, i]));
  const was = new Map(before.map(s => [s.id, s])), wanted = new Map(after.map(s => [s.id, s]));
  const here = (id: string) => work.shapes.some(s => s.id === id);

  // a shape that is to be another kind of shape cannot be edited into it: it goes, and comes back new
  for (const s of before) { const to = wanted.get(s.id); if (to && to.definition !== s.definition && here(s.id)) { say(remove(s.id)); was.delete(s.id); } }

  // new shapes, a run of them at a time: where they belong when that leaves each after what it is inside, else on top
  const isNew = (s: Shape) => !was.has(s.id);
  for (let i = 0; i < after.length; i++) {
    if (!isNew(after[i])) continue;
    let end = i; while (end + 1 < after.length && isNew(after[end + 1])) end++;
    const run = after.slice(i, end + 1), inRun = new Set(run.map(s => s.id)), next = after[end + 1], at = position();
    const spot = next && at.get(next.id);
    const fits = spot !== undefined && run.every(s => s.parent === undefined || inRun.has(s.parent) || (at.get(s.parent) ?? Infinity) < spot);
    say(insert(run, undefined, fits ? next.id : undefined));
    i = end;
  }

  // what each shape that stays holds
  for (const s of after) { const from = was.get(s.id); if (from && here(s.id)) say(...editsBetween(from, s)); }

  // shapes that are no longer wanted (one may have gone already, with the shape it was attached to)
  for (const s of before) if (!wanted.has(s.id) && here(s.id)) say(remove(s.id));

  // the order
  const order = after.filter(s => here(s.id)).map(s => s.id);
  // two ways to say it: shape by shape, or first each shape among those beside it (moving a shape that holds
  // others moves them too, so that can be far fewer edits); the shorter is said
  const ways = [inOrderEdits(work, order, []), inOrderEdits(work, order, besideEachOther(after.filter(s => here(s.id))))];
  edits.push(...(ways[1].length < ways[0].length ? ways[1] : ways[0]));
  return edits;
}

/** The shapes of a list in groups that are beside each other: those inside nothing in the list, then those inside each shape. */
function besideEachOther(shapes: Shape[]): string[][] {
  const ids = new Set(shapes.map(s => s.id)), groups = new Map<string, string[]>();
  for (const s of shapes) { const key = s.parent !== undefined && ids.has(s.parent) ? s.parent : ''; groups.set(key, [...(groups.get(key) ?? []), s.id]); }
  return [...groups.values()];
}

/**
 * The edits that put the shapes `order` names in that order in the canvas's list. Of each group in `first`, and
 * then of all of them, the longest run already in order stays put; each of the others goes right after the shape
 * it follows, taking what is inside it along.
 */
function inOrderEdits(canvas: Canvas, order: string[], first: string[][]): Edit[] {
  let work = canvas;
  const edits: Edit[] = [], index = new Map(order.map((id, i) => [id, i]));
  const say = (edit: Edit) => { work = produce(work, draft => applyEdit(draft, edit)); edits.push(edit); };
  for (const group of [...first, order]) {
    const among = new Set(group);
    const kept = inOrder(work.shapes.filter(s => among.has(s.id)).map(s => index.get(s.id)!));
    for (const id of group) {
      const i = index.get(id)!;
      if (kept.has(i)) continue;
      if (i === 0) {
        const head = work.shapes.find(s => index.has(s.id));
        if (head && head.id !== id) say(place(id, { before: head.id }));
        continue;
      }
      const follows = order[i - 1];
      if (work.shapes[work.shapes.findIndex(s => s.id === follows) + 1]?.id === id) continue;      // already there
      const inside = new Set([id, ...insideOf(work, id).map(s => s.id)]);
      if (inside.has(follows)) continue;
      const rest = work.shapes.filter(s => !inside.has(s.id)), next = rest[rest.findIndex(s => s.id === follows) + 1];
      say(place(id, next ? { before: next.id } : { after: follows }));
    }
  }
  return edits;
}

/** Which places of a list of numbers form its longest rising run: the numbers at those places, as a set. */
function inOrder(numbers: number[]): Set<number> {
  const tails: number[] = [], previous: number[] = new Array(numbers.length).fill(-1);      // tails[k]: where the lowest end of a run of k+1 is
  numbers.forEach((n, i) => {
    let lo = 0, hi = tails.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (numbers[tails[mid]] < n) lo = mid + 1; else hi = mid; }
    if (lo > 0) previous[i] = tails[lo - 1];
    tails[lo] = i;
  });
  const out = new Set<number>();
  for (let i = tails.length ? tails[tails.length - 1] : -1; i >= 0; i = previous[i]) out.add(numbers[i]);
  return out;
}
