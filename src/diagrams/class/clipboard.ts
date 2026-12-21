/**
 * Copying classes: the selected classes and the relations between them, as the class text format headed by
 * `%% cistem copy {positions}`. Pasting that adds copies (taken names become NameCopy, NameCopy2…).
 * Anything else pasted (Java, Kotlin, Mermaid) is left to the canvas's import.
 */
import { boxSize, parseCls, printCls, relId, type ClassBox, type ClassDoc } from '../../domain/cls';
import { editor, select } from '../../store/editor';
import { insert } from '../../core/edits';
import { hint } from '../../store/ui';
import { classShape, relationShape } from '../../kinds/class/convert';
import { apply } from '../freeform/actions';
import { classDoc, shapeOfClass } from './lens';
import { selectedClasses } from './actions';
import { copyName, hasClass } from './model';

const MARK = '%% cistem copy';

export function copy(): string | null {
  const d = classDoc(), names = new Set(selectedClasses());
  if (!names.size) return null;
  const sub: ClassDoc = { classes: d.classes.filter(c => names.has(c.name)), relations: d.relations.filter(r => names.has(r.from) && names.has(r.to)), pos: {} };
  const pos = Object.fromEntries([...names].filter(n => d.pos[n]).map(n => [n, d.pos[n]]));
  return `${MARK} ${JSON.stringify(pos)}\n` + printCls(sub);
}

export function paste(text: string, repeat: number): boolean {
  const first = text.split('\n', 1)[0];
  if (!first.startsWith(MARK)) return false;
  let pos: Record<string, { x: number; y: number }> = {};
  try { pos = JSON.parse(first.slice(MARK.length).trim() || '{}'); } catch { /* positions are optional */ }
  const p = parseCls(text);
  if (p.errors.length || !p.doc.classes.length) { hint(p.errors[0] ? `Couldn't paste: ${p.errors[0].message}` : 'Nothing to paste', 2400); return true; }

  const d = classDoc(), rename: Record<string, string> = {};
  const taken = (n: string) => hasClass(d, n) || Object.values(rename).includes(n);
  for (const c of p.doc.classes) rename[c.name] = taken(c.name) ? copyName(taken, c.name) : c.name;
  const names = Object.values(rename);
  // the copies, and the relations between them, put on the canvas as they are
  const ids = new Set((editor().open.doc as { shapes: { id: string }[] }).shapes.map(s => s.id)), idOf: Record<string, string> = {};
  for (const name of names) { let id = name; for (let n = 2; ids.has(id); n++) id = name + n; ids.add(id); idOf[name] = id; }
  let i = 0;
  const boxes = p.doc.classes.map(c => {
    const name = rename[c.name], o = pos[c.name], s = boxSize(c);
    return classShape({ ...(c as ClassBox), name }, o ? { x: o.x + 32 * repeat, y: o.y + 32 * repeat } : { x: 40 + (i++) * (s.w + 40), y: 40 }, idOf[name]);
  });
  // a relation to a class that is neither pasted nor here is left out
  const known = (n: string) => idOf[n] ?? shapeOfClass(n);
  const lines = p.doc.relations.map(r => ({ ...r, id: relId(), from: rename[r.from] ?? r.from, to: rename[r.to] ?? r.to }))
    .filter(r => known(r.from) && known(r.to)).map(r => relationShape(r, n => known(n)!));
  if (!apply(insert([...boxes, ...lines]))) return true;
  select({ type: 'shape', ids: names.map(n => shapeOfClass(n)).filter((id): id is string => !!id) });
  return true;
}
