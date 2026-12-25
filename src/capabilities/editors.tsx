/**
 * The editor for each type of property. A property's `type` names a capability (./index.ts); here each one gains
 * its editor, and a panel that shows a shape's properties asks for it by type. A new type brings its editor here:
 * no panel changes, and no property names a component.
 */
import { useEffect, useRef, type ComponentType } from 'react';
import type { PropertyDefinition } from '../core/model';
import { NoteEditor } from '../notes';
import { linkTargets, openItem } from '../notes/links';
import * as history from '../store/history';
import { capitalise } from '../lib/format';
import { CheckField, NumberField, SelectField, TextField } from '../ui/fields';

/** What an editor is given: the property, its value now, and where to save a new one. */
export interface EditorProps { p: PropertyDefinition; value: unknown; onSave: (name: string, value: unknown) => void }
export type PropertyEditor = ComponentType<EditorProps>;

const common = (p: PropertyDefinition) => ({ path: p.name, label: p.label ?? p.name, wide: p.wide });

/** Text: a box to type in, or a choice when the property has options. */
function TextEditor({ p, value, onSave }: EditorProps) {
  if (p.options) return <SelectField {...common(p)} value={String(value ?? p.options[0] ?? '')} options={p.options} labelOf={o => p.optionLabels?.[o] ?? o} onSave={onSave} />;
  return <TextField {...common(p)} value={String(value ?? '')} placeholder={p.placeholder} onSave={onSave} />;
}
const NumberEditor = ({ p, value, onSave }: EditorProps) => <NumberField {...common(p)} value={value} min={p.min} max={p.max} step={p.step} onSave={onSave} />;
const TickEditor = ({ p, value, onSave }: EditorProps) => <CheckField {...common(p)} value={!!value} onSave={onSave} />;

/** Markdown: formatted as it is typed, with a toolbar, `/` for blocks and `@` to link an item. One visit is one undo step. */
function MarkdownEditor({ p, value, onSave }: EditorProps) {
  const typing = useRef(false);
  const stop = () => { if (typing.current) { typing.current = false; history.end(); } };
  useEffect(() => stop, []);
  return (
    <div className={'md-field' + (p.wide ? ' wide' : '')} data-path={p.name}>
      <span className="md-label">{capitalise(p.label ?? p.name)}</span>
      <div className="item-notes">
        <NoteEditor value={String(value ?? '')} editable toolbar="fixed" placeholder={p.placeholder}
          onChange={md => onSave(p.name, md)}
          onFocus={() => { if (!typing.current) { typing.current = true; history.begin(); } }}
          onBlur={() => setTimeout(() => { if (!document.activeElement?.closest('.note-toolbar, .note-pop, .note-suggest')) stop(); }, 0)}
          linkTargets={linkTargets} onOpenItem={openItem} />
      </div>
    </div>
  );
}

export const editors: Record<string, PropertyEditor> = {
  text: TextEditor,
  number: NumberEditor,
  'yes-no': TickEditor,
  markdown: MarkdownEditor,
};
/** The editor for a property: its type's, or plain text for a type that has none yet. */
export const editorFor = (p: PropertyDefinition): PropertyEditor => editors[p.type] ?? TextEditor;
