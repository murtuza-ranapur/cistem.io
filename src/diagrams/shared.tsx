/** Pieces every diagram uses: typed access to the open document, the inline text editor, double-tap detection. */
import { useEffect, useRef, useState } from 'react';
import type { DiagramKind } from '../domain/document';
import { editor, useEditor, type DocOf } from '../store/editor';

/** The open document when it's of `kind` (components of a kind only render while it's open). */
export function useDoc<K extends DiagramKind>(_kind: K): DocOf<K> {
  return useEditor(s => s.open.doc) as DocOf<K>;
}
/** The open document of `kind`, outside React. */
export const docOf = <K extends DiagramKind>(_kind: K): DocOf<K> => editor().open.doc as DocOf<K>;

/**
 * A text box over the canvas for editing a label in place. It takes focus once the click that opened it
 * has landed, selects its text, commits on Enter or blur and cancels on Escape. An empty value isn't committed.
 */
export function InlineEdit({ id, value, style, onCommit, onCancel, onKeyDown, list, mono, allowEmpty, multiline, ariaLabel = 'Edit text' }: {
  id: string; value: string; style: React.CSSProperties;
  /** Commit an emptied box too (a label can be cleared; a name can't). */
  allowEmpty?: boolean;
  onCommit: (value: string) => void; onCancel: () => void;
  onKeyDown?: (ev: React.KeyboardEvent<HTMLInputElement & HTMLTextAreaElement>) => boolean | void;
  list?: string; mono?: boolean; ariaLabel?: string;
  /** Several lines: Shift+Enter starts a new line, Enter still finishes. */
  multiline?: boolean;
}) {
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [rows, setRows] = useState(Math.max(1, value.split('\n').length));
  const done = useRef(false);
  useEffect(() => {
    // focus after the double-click's own mouseup/click have landed, or they'd take focus straight back
    const t = setTimeout(() => { input.current?.focus({ preventScroll: true }); input.current?.select(); }, 0);
    return () => clearTimeout(t);
  }, []);
  const finish = (commit: boolean) => {
    if (done.current) return;
    done.current = true;
    const v = input.current?.value.trim() ?? '';
    if (commit && (v || allowEmpty)) onCommit(v); else onCancel();
  };
  const finishRef = useRef(finish); finishRef.current = finish;
  useEffect(() => {
    // a press anywhere else commits first: the canvas closes the box on pointerdown, which unmounts the
    // input before its blur could save the text
    const outside = (ev: PointerEvent) => { if (ev.target !== input.current) finishRef.current(true); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, []);
  const keys = (ev: React.KeyboardEvent<HTMLInputElement & HTMLTextAreaElement>) => {
    ev.stopPropagation();
    if (onKeyDown?.(ev)) return;
    if (ev.key === 'Enter' && !(multiline && ev.shiftKey)) { ev.preventDefault(); finish(true); }
    if (ev.key === 'Escape') finish(false);
  };
  const look = { ...style, ...(mono ? { fontFamily: 'var(--mono)' } : {}) };
  if (multiline) return (
    <textarea id={id} ref={input} aria-label={ariaLabel} autoComplete="off" spellCheck={false} rows={rows}
      defaultValue={value} style={{ ...look, resize: 'none', textAlign: look.textAlign ?? 'center' }}
      onInput={e => setRows(Math.max(1, e.currentTarget.value.split('\n').length))}
      onBlur={() => finish(true)} onKeyDown={keys} />
  );
  return (
    <input id={id} ref={input} type="text" aria-label={ariaLabel} autoComplete="off" spellCheck={false} list={list}
      defaultValue={value} style={look} onBlur={() => finish(true)} onKeyDown={keys} />
  );
}

/**
 * Double-click detection that survives re-rendering: a click re-renders what was clicked, which stops the
 * browser from pairing two clicks into a dblclick. Call on pointerdown; true on the second tap.
 */
export function useDoubleTap(ms = 400, slop = 6) {
  const last = useRef<{ key: string; t: number; x: number; y: number } | null>(null);
  return (key: string | null, ev: { clientX: number; clientY: number }): boolean => {
    const now = performance.now(), l = last.current;
    if (key && l && l.key === key && now - l.t < ms && Math.hypot(ev.clientX - l.x, ev.clientY - l.y) < slop) { last.current = null; return true; }
    last.current = key ? { key, t: now, x: ev.clientX, y: ev.clientY } : null;
    return false;
  };
}
