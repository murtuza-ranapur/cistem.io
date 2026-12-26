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

// ---------- a phone zooms in on small text inputs ----------

/** A text input smaller than this makes a phone zoom the page in on it. */
const SMALLEST_SIZE_A_PHONE_LEAVES_ALONE = 16;

function isWorkedByTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * How much the box is scaled down. Under a finger, text smaller than a phone leaves alone is typed at that size
 * and the whole box is scaled down to the size it is drawn at; anywhere else the box is not scaled.
 */
function scaleFor(place: TextPlace): number {
  const tooSmallForAPhone = place.fontSize < SMALLEST_SIZE_A_PHONE_LEAVES_ALONE;
  if (isWorkedByTouch() && tooSmallForAPhone) return place.fontSize / SMALLEST_SIZE_A_PHONE_LEAVES_ALONE;
  return 1;
}

// ---------- how the box looks ----------

/** The letters of the drawn text. Sizes are divided by the scale, so that scaled down they come out as drawn. */
function lettersLook(place: TextPlace, scale: number): CSSProperties {
  return {
    fontFamily: place.fontFamily,
    fontWeight: place.fontWeight,
    fontStyle: place.fontStyle,
    fontSize: place.fontSize / scale,
    letterSpacing: place.letterSpacing / scale,
    textTransform: place.textTransform as CSSProperties['textTransform'],
  };
}

/** A label lying on a line keeps the edge that clears the line from its letters. */
function haloLook(place: TextPlace): CSSProperties {
  if (!place.halo) return {};
  return { background: place.halo.color, boxShadow: `0 0 0 ${place.halo.width}px ${place.halo.color}` };
}

function boxLook(place: TextPlace, scale: number): CSSProperties {
  return {
    ...lettersLook(place, scale),
    color: place.color,
    lineHeight: place.line / scale + 'px',
    textAlign: place.align,
    whiteSpace: place.wrap ? 'pre-wrap' : 'pre',
    ...(place.wrap && { overflowWrap: 'break-word' }),
    ...(scale !== 1 && { transform: `scale(${scale})`, transformOrigin: '0 0' }),
    ...haloLook(place),
  };
}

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

/** Where the box's left edge goes, so that the text stays set from its own point. */
function leftFor(place: TextPlace, width: number): number {
  if (place.align === 'center') return place.x - width / 2;
  if (place.align === 'right') return place.x - width;
  return place.x;
}

/** Where the box's top edge goes, so that the block of lines grows the way the drawn one does. */
function topFor(place: TextPlace, height: number): number {
  if (place.grows === 'both') return place.y - height / 2;
  if (place.grows === 'up') return place.y - height;
  return place.y;
}

/** Sizes the box to what is typed in it and sets it from the text's own point. */
function fitToText(element: TextInput, place: TextPlace, multiline: boolean, scale: number, ruler: TextRuler): void {
  const width = widthFor(element.value, place, ruler);
  element.style.width = width / scale + 'px';
  const height = heightFor(element, place, multiline, scale);
  element.style.height = height / scale + 'px';
  element.style.left = leftFor(place, width) + 'px';
  element.style.top = topFor(place, height) + 'px';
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
