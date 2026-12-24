/**
 * Form controls bound to a field of the selected item by path. Every keystroke is saved (the canvas follows
 * as you type); the panel groups a field's edits into one undo step per focus.
 */
import * as fields from '../../../ui/fields';
import { produce } from 'immer';
import type { Node } from '../../../domain/model';
import { editParts, sysDoc } from '../state';
import { currentItem, editItem, renamedRefTarget, retargetRefs, setPath } from './paths';

/** Save a field of the selected item; renaming a table or column moves the foreign keys that point at it. */
export function setField(path: string, value: unknown) {
  const doc = sysDoc(), item = currentItem(doc)?.item; if (!item) return;
  const old = renamedRefTarget(item as Node, path);
  if (!old) { editItem(it => setPath(it, path, value)); return; }
  // a table or a column was renamed: every database that points at it follows, this one included
  const renamed = produce(item as Node, it => { setPath(it, path, value); }), to = renamedRefTarget(renamed, path)!;
  editParts(doc.nodes.filter(d => d.tables?.length).map(d => [d.id, (it: Node) => { if (it.id === item.id) setPath(it, path, value); retargetRefs(it, item.id, old, to); }] as const));
}

// The panel's fields save a field of the selected item unless told otherwise.
type Saved<P extends { onSave: unknown }> = Omit<P, 'onSave'> & Partial<Pick<P, 'onSave'>>;
export const TextField = (p: Saved<Parameters<typeof fields.TextField>[0]>) => <fields.TextField onSave={setField} {...p} />;
export const TextAreaField = (p: Saved<Parameters<typeof fields.TextAreaField>[0]>) => <fields.TextAreaField onSave={setField} {...p} />;
/** A quantity: never negative (the engine reads junk as 0). */
export const NumberField = (p: Saved<Parameters<typeof fields.NumberField>[0]>) => <fields.NumberField onSave={setField} {...p} min={p.min ?? 0} />;
export const SelectField = (p: Saved<Parameters<typeof fields.SelectField>[0]>) => <fields.SelectField onSave={setField} {...p} />;
export const CheckField = (p: Saved<Parameters<typeof fields.CheckField>[0]>) => <fields.CheckField onSave={setField} {...p} />;

/** Small buttons used across the panel. */
export const AddButton = ({ label, onClick, action }: { label: string; onClick: () => void; action: string }) =>
  <button type="button" className="small" data-action={action} onClick={onClick}>+ {label}</button>;
export const RemoveButton = ({ onClick, action }: { onClick: () => void; action: string }) =>
  <button type="button" className="x" data-action={action} aria-label="Remove" onClick={onClick}>×</button>;
export const DataList = ({ id, values }: { id: string; values: string[] }) =>
  <datalist id={id}>{values.map(v => <option key={v} value={v} />)}</datalist>;
