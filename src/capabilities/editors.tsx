/**
 * The editor for each type of property. A property's `type` names a capability (./index.ts); here each one gains
 * its editor, and a panel that shows a shape's properties asks for it by type. A new type brings its editor here:
 * no panel changes, and no property names a component.
 */
import { useEffect, useRef, type ComponentType, type RefObject } from 'react';
import type { TextPlace } from '../diagrams/freeform/textMarks';
import { lettersLook, linesLook, scaledDown, scaleFor } from '../diagrams/freeform/typed';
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

// ---------- typed where it is drawn ----------

/**
 * What an editor that sits on the canvas is given: the value, where and how the text is drawn (`place`), the
 * colour of what it is written on, where to save each change, and what to call when typing ends.
 */
export interface InPlaceProps {
  value: string;
  place: TextPlace;
  ground?: string;
  onChange: (value: string) => void;
  onDone: () => void;
}
export type InPlaceEditor = ComponentType<InPlaceProps>;

/** The editor's own pop-ups (its toolbar over a selection, its menus) are part of it, though drawn elsewhere on the page. */
const POP_UPS = '.note-toolbar, .note-pop, .note-suggest';
const isInAPopUp = (element: EventTarget | null) => element instanceof Element && element.closest(POP_UPS) !== null;
const aMenuIsOpen = () => document.querySelector('.note-suggest') !== null;

/** Everything typed while the editor is open is one step to undo. */
function useOneUndoStep(): void {
  useEffect(() => {
    history.begin();
    return () => history.end();
  }, []);
}

/** A press anywhere but in the editor (or one of its pop-ups) ends typing. */
function useDoneOnPressElsewhere(editor: RefObject<HTMLElement | null>, onDone: () => void): void {
  const latestDone = useRef(onDone);
  latestDone.current = onDone;
  useEffect(() => {
    const onPress = (event: PointerEvent) => {
      const inTheEditor = event.target instanceof Node && editor.current?.contains(event.target);
      if (!inTheEditor && !isInAPopUp(event.target)) latestDone.current();
    };
    document.addEventListener('pointerdown', onPress, true);
    return () => document.removeEventListener('pointerdown', onPress, true);
  }, []);
}

/** How wide markdown is typed when what draws it says no width. */
const WIDTH_WHEN_NONE_IS_SAID = 240;
/** The ground reaches a little past the words at their sides and under them, so nothing under them shows at their edge. */
const GROUND_MARGIN = 4;

/**
 * Markdown, typed on the canvas where it is drawn: formatted as it is typed, in the drawn text's letters and at
 * its width, with the toolbar over a selection, `/` for blocks and `@` to link an item. It shows all of the
 * text, on the colour of what it is written on. Each change is saved as it is made; Escape or a press elsewhere
 * ends it.
 */
function MarkdownInPlace({ value, place, ground = 'var(--panel)', onChange, onDone }: InPlaceProps) {
  const box = useRef<HTMLDivElement>(null);
  const scale = scaleFor(place);
  const width = place.wrap ?? WIDTH_WHEN_NONE_IS_SAID;
  useOneUndoStep();
  useDoneOnPressElsewhere(box, onDone);

  const onKeyDown = (event: React.KeyboardEvent) => {
    event.stopPropagation();
    const closesTheEditor = event.key === 'Escape' && !aMenuIsOpen();
    if (closesTheEditor) onDone();
  };
  const look = {
    ...lettersLook(place, scale), ...linesLook(place, scale), ...scaledDown(scale),
    left: place.x - GROUND_MARGIN, top: place.y, width: width / scale,
    padding: `0 ${GROUND_MARGIN / scale}px ${GROUND_MARGIN / scale}px`,
    background: ground,
  };
  return (
    <div id="ffEditRich" ref={box} className="md-inplace" style={look} onKeyDown={onKeyDown}>
      <NoteEditor value={value} editable autoFocus toolbar="floating" placeholder="What it is for…"
        onChange={onChange} linkTargets={linkTargets} onOpenItem={openItem} />
    </div>
  );
}

/** The editor a type brings to the canvas. A type with none is typed in the plain text box. */
export const inPlaceEditors: Record<string, InPlaceEditor> = {
  markdown: MarkdownInPlace,
};
