/**
 * The texts of a shape that can be typed into where they are drawn.
 *
 * Whatever draws a shape marks each such text with `data-text`: "label" for its label, or the name of the
 * property the text shows (a sequence note's "text", a block's "guard"). The mark sits inside the element that
 * carries the shape's `data-shape`. The canvas screen's one text box opens on the marked element, measured as the
 * browser drew it, so it is on the text at any zoom and no layout number is repeated here.
 *
 *   data-text            which text it is
 *   data-text-required   an emptied box changes nothing (a name cannot be empty)
 *   data-text-lines      it may run over several lines (Shift+Enter starts one)
 *   data-text-list       the id of a <datalist> with suggestions (a sequence's message labels)
 *
 * A text that is empty still needs a place: the kind marks an empty element where the text would be.
 */
export interface TextMark { text: string; el: Element; required: boolean; lines: boolean; list?: string }

const read = (el: Element): TextMark => ({
  text: el.getAttribute('data-text') || 'label', el,
  required: el.hasAttribute('data-text-required'), lines: el.hasAttribute('data-text-lines'), list: el.getAttribute('data-text-list') ?? undefined,
});
const within = (id: string) => `[data-shape="${CSS.escape(id)}"] [data-text], [data-shape="${CSS.escape(id)}"][data-text]`;

/** The marked texts of the shape `id`, in the order they are drawn: its name first. */
export const textMarks = (id: string): TextMark[] => typeof document === 'undefined' ? [] : [...document.querySelectorAll(within(id))].map(read);
export const textMark = (id: string, text: string): TextMark | undefined => textMarks(id).find(m => m.text === text);
/** The marked text an element is, or is part of. */
export const textMarkAt = (el: Element | null): TextMark | undefined => { const m = el?.closest('[data-text]'); return m ? read(m) : undefined; };

/** How a text is set across its place: an SVG text by its anchor, anything else by its alignment. */
export function alignOf(el: Element): 'left' | 'center' | 'right' {
  const cs = getComputedStyle(el), anchor = cs.getPropertyValue('text-anchor');
  if (el instanceof SVGElement && anchor) return anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left';
  return cs.textAlign === 'center' ? 'center' : cs.textAlign === 'right' || cs.textAlign === 'end' ? 'right' : 'left';
}

/**
 * Where the text box goes, in pixels from the corner of `stage`, and how its text is set: on the marked element
 * as it is drawn, in its size and weight, so typing starts where the text was and looks like it.
 */
export interface TextPlace { left: number; top: number; width: number; align: 'left' | 'center' | 'right'; fontSize?: number; fontWeight?: string }
/** The box's own edges (its padding and border, from `#ffEdit` in style.css), and the least it is wide. */
const BOX = { padX: 8, padY: 4, least: 120, size: { min: 11, max: 30 } };
export function placeOn(mark: TextMark, stage: DOMRect): TextPlace | null {
  const el = mark.el, r = el.getBoundingClientRect();
  // nothing drawn, and so nowhere measured (an empty SVG text has no box): the caller falls back
  if (!r.width && !r.height && !r.left && !r.top) return null;
  // the size the text is on screen: an SVG text's own size, times how far the canvas is zoomed
  const text = el instanceof SVGGElement ? el.querySelector('text') ?? el : el, cs = getComputedStyle(text);
  const zoom = text instanceof SVGGraphicsElement ? text.getScreenCTM()?.a ?? 1 : 1;
  const fontSize = Math.min(BOX.size.max, Math.max(BOX.size.min, (parseFloat(cs.fontSize) || 13) * zoom));
  const line = fontSize * 1.3, height = line + BOX.padY * 2;
  const align = alignOf(el), width = Math.max(BOX.least, r.width + fontSize * (align === 'center' ? 2.4 : 3.2));
  const left = align === 'center' ? r.left + r.width / 2 - width / 2 : align === 'right' ? r.right + BOX.padX - width : r.left - BOX.padX;
  // one line: centred on it; several: the box starts where the text starts
  const top = r.height > line * 1.6 ? r.top - BOX.padY : r.top + r.height / 2 - height / 2;
  return { left: left - stage.left, top: top - stage.top, width, align, fontSize, fontWeight: cs.fontWeight };
}
