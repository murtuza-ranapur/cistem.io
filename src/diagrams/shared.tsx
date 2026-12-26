/** Pieces every diagram uses: typed access to the open document, the inline text editor, double-tap detection. */
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { TextPlace } from './freeform/textMarks';
import type { DiagramKind } from '../domain/document';
import { editor, useEditor, type DocOf } from '../store/editor';

/** The open document when it's of `kind` (components of a kind only render while it's open). */
export function useDoc<K extends DiagramKind>(_kind: K): DocOf<K> {
  return useEditor(s => s.open.doc) as DocOf<K>;
}
/** The open document of `kind`, outside React. */
export const docOf = <K extends DiagramKind>(_kind: K): DocOf<K> => editor().open.doc as DocOf<K>;

/** A text input smaller than this makes a phone zoom the page in on it; a smaller one is drawn larger and scaled down. */
const PHONE_MIN = 16;
const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * The text of a shape, typed where it is drawn. The box has no edges of its own: it shows the letters as the
 * shape draws them (`place`, read from the drawn text), is as wide as what is typed, and stays set from the same
 * point, so typing starts on the text and nothing moves. The drawn letters are hidden meanwhile by whoever opens it.
 *
 * It takes focus once the click that opened it has landed, with all of its text selected, so typing replaces it
 * and a click in it puts the caret there. It commits on Enter or when left, and cancels on Escape.
 * An emptied box is committed only where `allowEmpty` says so.
 */
export function InlineEdit({ id, value, place, onCommit, onCancel, onKeyDown, list, allowEmpty, multiline, ariaLabel = 'Edit text' }: {
  id: string; value: string; place: TextPlace;
  /** Commit an emptied box too (a label can be cleared; a name can't). */
  allowEmpty?: boolean;
  onCommit: (value: string) => void; onCancel: () => void;
  onKeyDown?: (ev: React.KeyboardEvent<HTMLInputElement & HTMLTextAreaElement>) => boolean | void;
  list?: string; ariaLabel?: string;
  /** Several lines: Shift+Enter starts a new line, Enter still finishes. */
  multiline?: boolean;
}) {
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const done = useRef(false);
  // drawn larger and scaled down where a phone would otherwise zoom in on it
  const scale = coarse() && place.fontSize < PHONE_MIN ? place.fontSize / PHONE_MIN : 1;
  const font: React.CSSProperties = {
    fontFamily: place.fontFamily, fontWeight: place.fontWeight, fontStyle: place.fontStyle, fontSize: place.fontSize / scale,
    letterSpacing: place.letterSpacing / scale, textTransform: place.textTransform as React.CSSProperties['textTransform'],
  };
  /** How wide a run of text is drawn, in the box's own letters. */
  const measure = useRef<HTMLSpanElement | null>(null);
  const widthOf = (text: string) => {
    const span = measure.current ??= document.body.appendChild(Object.assign(document.createElement('span'), { className: 'text-measure' }));
    Object.assign(span.style, font, { fontSize: place.fontSize + 'px', letterSpacing: place.letterSpacing + 'px' });
    span.textContent = text;
    return span.getBoundingClientRect().width;
  };
  useEffect(() => () => { measure.current?.remove(); measure.current = null; }, []);

  /** Sizes the box to what is typed and sets it from the text's own point. */
  const fit = () => {
    const el = input.current; if (!el) return;
    const width = place.wrap ?? Math.ceil(Math.max(0, ...el.value.split('\n').map(widthOf))) + 2;
    el.style.width = width / scale + 'px';
    let height = place.line;
    if (multiline) { el.style.height = '0px'; height = Math.max(place.line, el.scrollHeight * scale); }
    el.style.height = height / scale + 'px';
    el.style.left = (place.align === 'center' ? place.x - width / 2 : place.align === 'right' ? place.x - width : place.x) + 'px';
    el.style.top = (place.grows === 'both' ? place.y - height / 2 : place.grows === 'up' ? place.y - height : place.y) + 'px';
  };
  useLayoutEffect(fit);

  useEffect(() => {
    // focus after the double-click's own mouseup/click have landed, or they'd take focus straight back
    const t = setTimeout(() => {
      const el = input.current; if (!el) return;
      el.focus({ preventScroll: true }); el.select();
    }, 0);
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
  const look: React.CSSProperties = {
    ...font, color: place.color, lineHeight: place.line / scale + 'px', textAlign: place.align,
    ...(scale !== 1 && { transform: `scale(${scale})`, transformOrigin: '0 0' }),
    // a label lying on a line keeps the edge that clears the line from its letters
    ...(place.halo && { background: place.halo.color, boxShadow: `0 0 0 ${place.halo.width}px ${place.halo.color}` }),
    ...(place.wrap ? { whiteSpace: 'pre-wrap', overflowWrap: 'break-word' } : { whiteSpace: 'pre' }),
  };
  const shared = { id, ref: input, 'aria-label': ariaLabel, autoComplete: 'off', spellCheck: false, defaultValue: value, style: look, onInput: fit, onBlur: () => finish(true), onKeyDown: keys };
  return multiline ? <textarea {...shared} rows={1} /> : <input {...shared} type="text" list={list} />;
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
