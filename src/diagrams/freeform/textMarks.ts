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
 *   data-text-wrap       the width it wraps at, when what draws it wraps it
 *   data-text-line       the height of its lines, when one line cannot tell
 *   data-text-grows      which way its block grows as lines are added: down (the default), both, up
 *
 * While a text is typed its mark carries `data-typing`, and its drawn letters are hidden: the box shows them.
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
 * Where a text is typed and how it looks, read from the text as the browser drew it, so the box laid over it
 * shows the same letters in the same place: its typeface, size (at the canvas's zoom), weight, colour and line
 * height. Positions are in pixels from the corner of `stage`.
 *
 *   x, align     the point the text is set from: its left edge, its middle or its right edge
 *   y, grows     the block's top, middle or bottom: the edge that stays put as lines are added
 *   line         the height of one line; `content` the height of the letters' own box within it
 *   wrap         the width the text wraps at, when the shape wraps it
 *   halo         the colour and width of the edge drawn round the letters (a label lying on a line)
 */
export interface TextPlace {
  x: number; align: 'left' | 'center' | 'right';
  y: number; grows: 'down' | 'both' | 'up';
  line: number; content: number; wrap?: number;
  fontSize: number; fontFamily: string; fontWeight: string; fontStyle: string; letterSpacing: number; textTransform: string; color: string;
  halo?: { color: string; width: number };
}

/** The first text element of a mark with letters in it, else its first. */
const firstText = (el: Element): SVGTextElement | undefined => {
  const all: SVGTextElement[] = el instanceof SVGTextElement ? [el] : [...el.querySelectorAll('text')];
  return all.find(t => t.getNumberOfChars() > 0) ?? all[0];
};
/** How many lines a mark draws: a group's texts, or a text's spans. */
const drawnLines = (el: Element) => Math.max(1, el instanceof SVGTextElement ? el.querySelectorAll('tspan[x], tspan[dy], tspan[y]').length : el.querySelectorAll('text').length);

export function placeOn(mark: TextMark, stage: DOMRect): TextPlace | null {
  const el = mark.el, text = firstText(el);
  if (!(el instanceof SVGGraphicsElement) || !text) return null;
  // the letters' own box (not their halo), and how far the canvas is zoomed
  const box = el.getBBox(), m = el.getScreenCTM();
  if (!m || (!box.width && !box.height)) return null;
  const zoom = m.a, left = m.e + box.x * zoom - stage.left, top = m.f + box.y * m.d - stage.top, width = box.width * zoom, height = box.height * m.d;
  const cs = getComputedStyle(text), fontSize = (parseFloat(cs.fontSize) || 13) * zoom;
  const n = drawnLines(el);
  const content = (text.getNumberOfChars() ? text.getExtentOfChar(0).height * zoom : 0) || Math.min(height, fontSize * 1.3);
  const said = parseFloat(el.getAttribute('data-text-line') ?? '') * zoom;
  const line = n > 1 ? (height - content) / (n - 1) : said || content;
  const align = alignOf(el), wrap = parseFloat(el.getAttribute('data-text-wrap') ?? '') * zoom || undefined;
  const grows = (el.getAttribute('data-text-grows') ?? 'down') as TextPlace['grows'];
  // the block of lines: each line's letters sit in the middle of it
  const blockTop = top - (line - content) / 2, block = n * line;
  const halo = cs.stroke && cs.stroke !== 'none' && cs.paintOrder.startsWith('stroke') ? { color: cs.stroke, width: (parseFloat(cs.strokeWidth) || 0) * zoom / 2 } : undefined;
  return {
    x: align === 'center' ? left + width / 2 : align === 'right' ? left + width : left, align,
    y: grows === 'both' ? blockTop + block / 2 : grows === 'up' ? blockTop + block : blockTop, grows,
    line, content, wrap, fontSize, fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle,
    letterSpacing: (parseFloat(cs.letterSpacing) || 0) * zoom, textTransform: cs.textTransform, color: cs.fill, halo,
  };
}
