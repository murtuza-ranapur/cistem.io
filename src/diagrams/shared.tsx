/** Pieces every diagram uses: typed access to the open document, double-tap detection. */
import { useRef } from 'react';
import type { DiagramKind } from '../domain/document';
import { editor, useEditor, type DocOf } from '../store/editor';

/** The open document when it's of `kind` (components of a kind only render while it's open). */
export function useDoc<K extends DiagramKind>(_kind: K): DocOf<K> {
  return useEditor(s => s.open.doc) as DocOf<K>;
}
/** The open document of `kind`, outside React. */
export const docOf = <K extends DiagramKind>(_kind: K): DocOf<K> => editor().open.doc as DocOf<K>;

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
