/**
 * Making typed text look like drawn text, and putting it where the drawn text is.
 *
 * Every in-place editor is built from these: the plain text box (./TextBox.tsx) and a type's own editor
 * (src/capabilities/editors.tsx). `place` is the drawn text as ./textMarks.ts read it.
 */
import type { CSSProperties } from 'react';
import { startWhenSetFrom } from '../../lib/edges';
import type { TextPlace } from './textMarks';

// ---------- a phone zooms in on small text ----------

/** Text smaller than this makes a phone zoom the page in on the thing it is typed in. */
const SMALLEST_SIZE_A_PHONE_LEAVES_ALONE = 16;

const isWorkedByTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * How much an editor is scaled down. Under a finger, text smaller than a phone leaves alone is typed at that size
 * and the whole editor is scaled down to the size it is drawn at; anywhere else it is not scaled.
 */
export function scaleFor(place: TextPlace): number {
  const tooSmallForAPhone = place.fontSize < SMALLEST_SIZE_A_PHONE_LEAVES_ALONE;
  return isWorkedByTouch() && tooSmallForAPhone ? place.fontSize / SMALLEST_SIZE_A_PHONE_LEAVES_ALONE : 1;
}

/** An editor drawn larger is scaled back down from its corner. */
export const scaledDown = (scale: number): CSSProperties =>
  (scale === 1 ? {} : { transform: `scale(${scale})`, transformOrigin: '0 0' });

// ---------- the look of the drawn text ----------
// Sizes are divided by the scale, so that scaled down they come out as drawn.

export const lettersLook = (place: TextPlace, scale: number): CSSProperties => ({
  fontFamily: place.fontFamily,
  fontWeight: place.fontWeight,
  fontStyle: place.fontStyle,
  fontSize: place.fontSize / scale,
  letterSpacing: place.letterSpacing / scale,
  textTransform: place.textTransform as CSSProperties['textTransform'],
});

export const linesLook = (place: TextPlace, scale: number): CSSProperties => ({
  color: place.color,
  lineHeight: place.line / scale + 'px',
  textAlign: place.align,
});

// ---------- where it goes ----------

/** The corner of something `width` by `height` that is set from the text's own point, as the drawn text is. */
export const cornerFor = (place: TextPlace, width: number, height: number) => ({
  left: startWhenSetFrom(place.align, place.x, width),
  top: startWhenSetFrom(place.grows, place.y, height),
});
