/**
 * The text of a shape, typed where it is drawn.
 *
 * The box has no edges of its own. It shows the letters as the shape draws them (`place`, read from the drawn
 * text by ./textMarks.ts), is as wide as what is typed, and stays set from the same point, so typing starts on
 * the text and nothing moves. Whoever opens it hides the drawn letters meanwhile.
 *
 * It takes focus once the click that opened it has landed, with all of its text selected, so typing replaces it
 * and a click in it puts the caret there. It commits on Enter or when left, and cancels on Escape.
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import type { TextPlace } from './textMarks';
import { cornerFor, lettersLook, linesLook, scaledDown, scaleFor } from './typed';

type TextInput = HTMLInputElement & HTMLTextAreaElement;

interface TextBoxProps {
  id: string;
  value: string;
  place: TextPlace;
  onCommit: (value: string) => void;
  onCancel: () => void;
  /** Commit an emptied box too (a label can be cleared; a name can't). */
  allowEmpty?: boolean;
  /** Several lines: Shift+Enter starts a new line, Enter still finishes. */
  multiline?: boolean;
  /** The id of a <datalist> with suggestions. */
  list?: string;
  ariaLabel?: string;
}

// ---------- how the box looks ----------

/** A label lying on a line keeps the edge that clears the line from its letters. */
const haloLook = (place: TextPlace): CSSProperties =>
  (place.halo ? { background: place.halo.color, boxShadow: `0 0 0 ${place.halo.width}px ${place.halo.color}` } : {});

/** Text that the shape wraps is wrapped at the same width; any other keeps to the lines it is typed in. */
const wrappingLook = (place: TextPlace): CSSProperties =>
  (place.wrap ? { whiteSpace: 'pre-wrap', overflowWrap: 'break-word' } : { whiteSpace: 'pre' });

/** The box shows the drawn text's letters and lines, wrapped as it is, at the size it is drawn. */
const boxLook = (place: TextPlace, scale: number): CSSProperties => ({
  ...lettersLook(place, scale),
  ...linesLook(place, scale),
  ...wrappingLook(place),
  ...scaledDown(scale),
  ...haloLook(place),
});

// ---------- how big the box is, and where ----------

/** Measures how wide text is drawn in the box's letters, with a hidden element the browser lays out. */
class TextRuler {
  private span: HTMLSpanElement | null = null;

  widthOf(text: string, place: TextPlace): number {
    const span = this.span ?? this.make();
    Object.assign(span.style, lettersLook(place, 1), { fontSize: place.fontSize + 'px', letterSpacing: place.letterSpacing + 'px' });
    span.textContent = text;
    return span.getBoundingClientRect().width;
  }

  remove(): void {
    this.span?.remove();
    this.span = null;
  }

  private make(): HTMLSpanElement {
    const span = document.createElement('span');
    span.className = 'text-measure';
    document.body.append(span);
    this.span = span;
    return span;
  }
}

/** Room for the caret after the last letter. */
const CARET_ROOM = 2;

/** As wide as the text wraps at, or else as its widest line. */
function widthFor(text: string, place: TextPlace, ruler: TextRuler): number {
  if (place.wrap) return place.wrap;
  const lineWidths = text.split('\n').map(line => ruler.widthOf(line, place));
  const widest = Math.max(0, ...lineWidths);
  return Math.ceil(widest) + CARET_ROOM;
}

/** As tall as its lines. A box of several lines is asked how tall its text is once it has its width. */
function heightFor(element: TextInput, place: TextPlace, multiline: boolean, scale: number): number {
  if (!multiline) return place.line;
  element.style.height = '0px';
  const textHeight = element.scrollHeight * scale;
  return Math.max(place.line, textHeight);
}

/** Sizes the box to what is typed in it and sets it from the text's own point. */
function fitToText(element: TextInput, place: TextPlace, multiline: boolean, scale: number, ruler: TextRuler): void {
  const width = widthFor(element.value, place, ruler);
  element.style.width = width / scale + 'px';
  const height = heightFor(element, place, multiline, scale);
  element.style.height = height / scale + 'px';
  const corner = cornerFor(place, width, height);
  element.style.left = corner.left + 'px';
  element.style.top = corner.top + 'px';
}

// ---------- taking focus, and finishing ----------

/** Focus goes to the box after the double-click's own mouse-up and click have landed, or they would take it back. */
function useFocusWithAllSelected(input: RefObject<TextInput | null>): void {
  useEffect(() => {
    const afterTheClick = setTimeout(() => {
      input.current?.focus({ preventScroll: true });
      input.current?.select();
    }, 0);
    return () => clearTimeout(afterTheClick);
  }, []);
}

/**
 * A press anywhere else finishes typing first. The canvas closes the box on that press, which takes the input
 * off the page before its own "left" event could save the text.
 */
function useFinishOnPressElsewhere(input: RefObject<TextInput | null>, finish: RefObject<(commit: boolean) => void>): void {
  useEffect(() => {
    const onPress = (event: PointerEvent) => {
      const pressedElsewhere = event.target !== input.current;
      if (pressedElsewhere) finish.current(true);
    };
    document.addEventListener('pointerdown', onPress, true);
    return () => document.removeEventListener('pointerdown', onPress, true);
  }, []);
}

// ---------- the box ----------

export function TextBox({ id, value, place, onCommit, onCancel, allowEmpty, multiline = false, list, ariaLabel = 'Edit text' }: TextBoxProps) {
  const input = useRef<TextInput>(null);
  const ruler = useRef(new TextRuler());
  const finished = useRef(false);
  const scale = scaleFor(place);

  const fit = () => {
    if (input.current) fitToText(input.current, place, multiline, scale, ruler.current);
  };
  useLayoutEffect(fit);
  useEffect(() => () => ruler.current.remove(), []);

  const finish = (commit: boolean) => {
    if (finished.current) return;
    finished.current = true;
    const typed = input.current?.value.trim() ?? '';
    const mayCommit = typed !== '' || allowEmpty;
    if (commit && mayCommit) onCommit(typed);
    else onCancel();
  };
  const latestFinish = useRef(finish);
  latestFinish.current = finish;

  useFocusWithAllSelected(input);
  useFinishOnPressElsewhere(input, latestFinish);

  const onKeyDown = (event: KeyboardEvent<TextInput>) => {
    event.stopPropagation();
    const startsNewLine = multiline && event.shiftKey;
    if (event.key === 'Enter' && !startsNewLine) {
      event.preventDefault();
      finish(true);
    }
    if (event.key === 'Escape') finish(false);
  };

  const shared = {
    id, ref: input, 'aria-label': ariaLabel, autoComplete: 'off', spellCheck: false, defaultValue: value,
    style: boxLook(place, scale), onInput: fit, onBlur: () => finish(true), onKeyDown,
  };
  if (multiline) return <textarea {...shared} rows={1} />;
  return <input {...shared} type="text" list={list} />;
}
