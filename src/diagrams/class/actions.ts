/** Everything that changes a class diagram: adding, renaming, members, relations, importing, organising. */
import { sysOf } from '../../kinds/system/merge';
import {
  boxSize, layoutCls, mergeCls, parseMember, isMethod, renameClass, fromTables, fromAvro,
  type ClassBox, type ClassDoc, type ClassKind, type Member, type Vis,
} from '../../domain/cls';
import { editor, selectOne } from '../../store/editor';
import * as history from '../../store/history';
import { centre } from '../../store/viewport';
import { fitView } from '../../store/commands';
import { startLabel } from '../freeform/actions';
import { hint } from '../../store/ui';
import { peek, systemTabs } from '../../store/tabs';
import { animate } from '../../lib/browser';
import { relabel } from '../freeform/actions';
import { produce } from 'immer';
import { clearProperty, insert, move, setLabel } from '../../core/edits';
import type { Shape } from '../../core/model';
import { classShape } from '../../kinds/class/convert';
import { apply } from '../freeform/actions';
import { classDoc, classOfShape, editPart, makeClasses, partEdits, picked, shapeOfClass } from './lens';
import { findClass, freeName, hasClass, isName, rectOf, snap } from './model';

const doc = classDoc;
/** An id for a new class's shape: its name, unless a shape is already called that. */
function freeId(name: string): string {
  const ids = new Set(classDocCanvasIds());
  let id = name;
  for (let i = 2; ids.has(id); i++) id = name + i;
  return id;
}
const classDocCanvasIds = () => (editor().open.doc as { shapes: { id: string }[] }).shapes.map(s => s.id);
const taken = (n: string) => hasClass(doc(), n);
/** The selected class names (the primary first). */
export const selectedClasses = () => picked(editor().selection).classes;
/** Select the class called `name`. */
export const selectClass = (name: string) => { const id = shapeOfClass(name); if (id) selectOne('shape', id); };

// ---------- adding ----------
const NEW_NAME: Record<ClassKind, string> = { class: 'NewClass', abstract: 'AbstractThing', interface: 'NewInterface', enum: 'NewEnum', record: 'NewRecord' };

/** The free spot nearest the middle of the view, for a box of w × h. */
function freeSpot(w: number, h: number) {
  const c = centre(), rects = doc().classes.map(x => rectOf(doc(), x));
  const free = (x: number, y: number) => rects.every(o => x + w + 24 <= o.x || o.x + o.w + 24 <= x || y + h + 24 <= o.y || o.y + o.h + 24 <= y);
  for (let ring = 0; ring < 14; ring++) for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
    const x = snap(c.x - w / 2 + dx * (w + 40)), y = snap(c.y - h / 2 + dy * (h + 40));
    if (free(x, y)) return { x, y };
  }
  return { x: snap(c.x), y: snap(c.y) };
}

/** Add a class (at `at`, or the nearest free spot) and start naming it. */
export function addClass(kind: ClassKind, at?: { x: number; y: number }) {
  const name = freeName(taken, NEW_NAME[kind]);
  const c: ClassBox = { name, kind, fields: kind === 'enum' ? [{ vis: '', name: 'FIRST', type: '' }, { vis: '', name: 'SECOND', type: '' }] : [], methods: [] };
  const s = boxSize(c), p = at ?? freeSpot(s.w, s.h);
  if (!apply(insert([classShape(c, p, freeId(name))]))) return;
  selectClass(name);
  requestAnimationFrame(() => startRename(name));
}

// ---------- renaming and members ----------
/** Start typing a class's name on its box. */
export const startRename = (name: string) => { const id = shapeOfClass(name); if (id) startLabel(id); };

/** Rename a class (members' types and relations follow). False, with a hint, when the name won't do. */
export function tryRename(from: string, to: string): boolean {
  if (from === to) return true;
  if (!isName(to)) { hint('Class names are letters, digits, _ and $ (no spaces)', 2000); return false; }
  if (taken(to)) { hint(`There's already a class ${to}`, 1800); return false; }
  // the box takes the new name; every member typed with the old name, in any class, now says the new one.
  // Relations join the boxes' shapes, not their names, so they follow without being touched.
  const was = doc(), next = produce(was, d => renameClass(d as ClassDoc, from, to)), id = shapeOfClass(from);
  if (!id) return false;
  return apply(setLabel(id, to), ...was.classes.flatMap((c, i) => partEdits(c.name, (x: ClassBox) => { x.fields = next.classes[i].fields; x.methods = next.classes[i].methods; })));
}

/** Commit the text typed over member `i` of a class: a member line, or an enum constant. */
export function editMember(name: string, kind: 'f' | 'm', i: number, text: string) {
  const c = findClass(doc(), name); if (!c) return;
  if (c.kind === 'enum') {
    if (isName(text)) editPart(name, (box: ClassBox) => { box.fields[i] = { vis: '', name: text, type: '' }; });
    return;
  }
  const m = parseMember(text);
  if (!m) { hint('Not a member. Try  - name: Type  or  + method(arg: Type): Result', 2200); return; }
  editPart(name, (box: ClassBox) => {
    (kind === 'f' ? box.fields : box.methods).splice(i, 1);
    const into = isMethod(m) ? box.methods : box.fields;
    into.splice(isMethod(m) === (kind === 'm') ? i : into.length, 0, m);
  });
}

/** The panel's one-line add: "- fee: Money", "+ retry(n: int): void", or enum constants "A, B". Returns an error hint or null. */
export function addMember(name: string, kind: 'f' | 'm', raw: string): string | null {
  const c = findClass(doc(), name); if (!c || !raw.trim()) return null;
  if (c.kind === 'enum') {
    const names = raw.split(',').map(x => x.trim()).filter(isName);
    if (names.length) editPart(name, (box: ClassBox) => { box.fields.push(...names.map(n => ({ vis: '' as Vis, name: n, type: '' }))); });
    return null;
  }
  const text = raw.trim();
  const m = parseMember(kind === 'm' && !text.includes('(') ? text.replace(/^([+\-#~]?\s*[A-Za-z_$][\w$]*)/, '$1()') : text);
  if (!m) return kind === 'm' ? 'Try  + retry(n: int): void' : 'Try  - fee: Money';
  if (!m.vis && !/^[+\-#~]/.test(text)) m.vis = kind === 'm' ? '+' : '-';
  editPart(name, (box: ClassBox) => { (isMethod(m) ? box.methods : box.fields).push(m); });
  return null;
}

/** Change one member in place (the panel's rows). */
export function updateMember(name: string, kind: 'f' | 'm', i: number, fn: (m: Member) => void) {
  editPart(name, (box: ClassBox) => { const m = (kind === 'f' ? box.fields : box.methods)[i]; if (m) fn(m); });
}
export function removeMember(name: string, kind: 'f' | 'm', i: number) {
  editPart(name, (box: ClassBox) => { (kind === 'f' ? box.fields : box.methods).splice(i, 1); });
}

// ---------- selection commands (the shell's Delete / ⌘A / arrows): classes and relations are shapes ----------
// typing on a class's box renames the class, wherever it is used
relabel.class = (id, text) => { const name = classOfShape(id); return name === undefined ? undefined : tryRename(name, text); };

// ---------- importing and organising ----------
/** Merge classes read from code, Mermaid or a generator into the diagram (new ones are laid out next to the others). */
export function importDoc(incoming: ClassDoc, what: string) {
  let res = { added: [] as string[], updated: [] as string[] };
  const next = produce(doc(), draft => {
    res = mergeCls(draft, incoming);
    const fresh = new Set(res.added);
    if (fresh.size) Object.assign(draft.pos, draft.classes.length === fresh.size ? layoutCls(draft) : layoutCls(draft, fresh));
  });
  if (!makeClasses(next)) return;
  const first = res.added[0] ?? res.updated[0];
  if (first) selectClass(first);
  requestAnimationFrame(() => fitView());
  const n = res.added.length + res.updated.length;
  hint(`Read ${res.added.length} new and ${res.updated.length} updated class${n === 1 ? '' : 'es'} from ${what}`, 2600);
}

/** Lay the classes out again, gliding them to their new places (one undo step). */
export function organise() {
  const d = doc(), target = layoutCls(d), from = d.pos;
  history.begin();
  // a class not placed yet is put straight where it goes
  apply(...d.classes.filter(c => !from[c.name] && target[c.name]).flatMap(c => {
    const id = shapeOfClass(c.name), shape = id && (editor().open.doc as { shapes: Shape[] }).shapes.find(s => s.id === id);
    return shape ? [clearProperty(shape.id, 'unplaced'), move(shape.id, target[c.name].x - shape.location.x, target[c.name].y - shape.location.y, true)] : [];
  }));
  // each frame of the animation moves every class a little further: by how far it still is from where it should be now
  animate(280, t => {
    const now = doc().pos;
    apply(...Object.keys(target).flatMap(n => {
      const id = shapeOfClass(n), a = from[n] ?? target[n], b = target[n], at = now[n];
      if (!id || !at) return [];
      const dx = a.x + (b.x - a.x) * t - at.x, dy = a.y + (b.y - a.y) * t - at.y;
      return dx || dy ? [move(id, dx, dy, true)] : [];
    }));
  }, () => { history.end(); fitView(); });
}

// ---------- generators (from the system diagrams open on this device) ----------
export interface Source { label: string; make: () => ClassDoc }
export function sources(): Source[] {
  const out: Source[] = [];
  for (const t of systemTabs()) {
    const open = peek(t.key)?.open; if (open?.kind !== 'system') continue;
    for (const n of sysOf(open.doc).nodes) {
      if (n.tables?.length) { const tables = n.tables; out.push({ label: `${n.name} tables`, make: () => fromTables(structuredClone(tables), n.name) }); }
      if (typeof n.schema === 'string' && n.schema.trim().startsWith('{')) { const schema = n.schema; out.push({ label: `${n.name} schema`, make: () => fromAvro(schema) }); }
    }
  }
  return out;
}
