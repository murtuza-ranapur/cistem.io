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

function read(element: Element): TextMark {
  return {
    text: element.getAttribute('data-text') || 'label',
    el: element,
    required: element.hasAttribute('data-text-required'),
    lines: element.hasAttribute('data-text-lines'),
    list: element.getAttribute('data-text-list') ?? undefined,
  };
}

/** The marked texts of the shape `id`, in the order they are drawn: its name first. */
export function textMarks(id: string): TextMark[] {
  if (typeof document === 'undefined') return [];
  const shape = `[data-shape="${CSS.escape(id)}"]`;
  const marked = document.querySelectorAll(`${shape} [data-text], ${shape}[data-text]`);
  return [...marked].map(read);
}

/** One of a shape's marked texts, by which text it is ("label", or a property's name). */
export function textMark(id: string, text: string): TextMark | undefined {
  return textMarks(id).find(mark => mark.text === text);
}

/** The marked text an element is, or is part of. */
export function textMarkAt(element: Element | null): TextMark | undefined {
  const marked = element?.closest('[data-text]');
  return marked ? read(marked) : undefined;
}

/** How a text is set across its place: an SVG text by its anchor, anything else by its alignment. */
export function alignOf(element: Element): 'left' | 'center' | 'right' {
  const style = getComputedStyle(element);
  const anchor = style.getPropertyValue('text-anchor');
  if (element instanceof SVGElement && anchor) {
    if (anchor === 'middle') return 'center';
    if (anchor === 'end') return 'right';
    return 'left';
  }
  if (style.textAlign === 'center') return 'center';
  if (style.textAlign === 'right' || style.textAlign === 'end') return 'right';
  return 'left';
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

// ---------- reading a drawn text ----------

/** The first text element of a mark with letters in it, else its first. */
function firstText(mark: Element): SVGTextElement | undefined {
  const texts: SVGTextElement[] = mark instanceof SVGTextElement ? [mark] : [...mark.querySelectorAll('text')];
  return texts.find(text => text.getNumberOfChars() > 0) ?? texts[0];
}

/** How many lines a mark draws: a text's placed spans, or a group's texts. Never fewer than one. */
function drawnLineCount(mark: Element): number {
  const lines = mark instanceof SVGTextElement ? mark.querySelectorAll('tspan[x], tspan[dy], tspan[y]') : mark.querySelectorAll('text');
  return Math.max(1, lines.length);
}

/** A number a mark states about itself (`data-text-line`), in canvas units; undefined when it states none. */
function statedNumber(mark: Element, attribute: string): number | undefined {
  const stated = parseFloat(mark.getAttribute(attribute) ?? '');
  return Number.isFinite(stated) ? stated : undefined;
}

interface ScreenBox { left: number; top: number; width: number; height: number }

/**
 * The box of a mark's letters on the screen, measured from the stage's corner. It is the letters' own box (their
 * halo is left out), put through the transform the browser drew them with.
 */
function lettersBox(mark: SVGGraphicsElement, toScreen: DOMMatrix, stage: DOMRect): ScreenBox {
  const letters = mark.getBBox();
  return {
    left: toScreen.e + letters.x * toScreen.a - stage.left,
    top: toScreen.f + letters.y * toScreen.d - stage.top,
    width: letters.width * toScreen.a,
    height: letters.height * toScreen.d,
  };
}

/** How tall one line of letters is on the screen: the browser's own measure of a letter, else what the font size gives. */
function lettersHeight(text: SVGTextElement, zoom: number, box: ScreenBox, fontSize: number): number {
  const measured = text.getNumberOfChars() > 0 ? text.getExtentOfChar(0).height * zoom : 0;
  return measured || Math.min(box.height, fontSize * 1.3);
}

/**
 * The height of a line. Several drawn lines tell it themselves: the block is the letters of one line plus the
 * steps between lines. One line cannot, so the mark may state it; else a line is as tall as its letters.
 */
function lineHeight(mark: Element, lineCount: number, box: ScreenBox, letters: number, zoom: number): number {
  if (lineCount > 1) return (box.height - letters) / (lineCount - 1);
  const stated = statedNumber(mark, 'data-text-line');
  return stated ? stated * zoom : letters;
}

/** The edge the text is set from: its left, its middle or its right. */
function anchorX(align: TextPlace['align'], box: ScreenBox): number {
  if (align === 'center') return box.left + box.width / 2;
  if (align === 'right') return box.left + box.width;
  return box.left;
}

/** The edge of the block of lines that stays put as lines are added: its top, its middle or its bottom. */
function anchorY(grows: TextPlace['grows'], blockTop: number, blockHeight: number): number {
  if (grows === 'both') return blockTop + blockHeight / 2;
  if (grows === 'up') return blockTop + blockHeight;
  return blockTop;
}

/** The edge drawn round the letters to clear what is behind them (a label lying on a line), if there is one. */
function haloOf(style: CSSStyleDeclaration, zoom: number): TextPlace['halo'] {
  const hasEdge = style.stroke !== '' && style.stroke !== 'none';
  const edgeIsBehindLetters = style.paintOrder.startsWith('stroke');
  if (!hasEdge || !edgeIsBehindLetters) return undefined;
  const edgeWidth = parseFloat(style.strokeWidth) || 0;
  // half the edge shows outside the letters
  return { color: style.stroke, width: edgeWidth * zoom / 2 };
}

/** Where and how the marked text is drawn. Null when nothing is drawn to read (an empty text has no box). */
export function placeOn(mark: TextMark, stage: DOMRect): TextPlace | null {
  const element = mark.el;
  const text = firstText(element);
  if (!(element instanceof SVGGraphicsElement) || !text) return null;

  const toScreen = element.getScreenCTM();
  if (!toScreen) return null;
  const box = lettersBox(element, toScreen, stage);
  if (!box.width && !box.height) return null;

  const zoom = toScreen.a;
  const style = getComputedStyle(text);
  const fontSize = (parseFloat(style.fontSize) || 13) * zoom;
  const lineCount = drawnLineCount(element);
  const letters = lettersHeight(text, zoom, box, fontSize);
  const line = lineHeight(element, lineCount, box, letters, zoom);

  // each line's letters sit in the middle of the line, so the block starts half the spare room above them
  const blockTop = box.top - (line - letters) / 2;
  const blockHeight = lineCount * line;

  const align = alignOf(element);
  const grows = (element.getAttribute('data-text-grows') ?? 'down') as TextPlace['grows'];
  const wrapWidth = statedNumber(element, 'data-text-wrap');

  return {
    x: anchorX(align, box), align,
    y: anchorY(grows, blockTop, blockHeight), grows,
    line, content: letters,
    wrap: wrapWidth ? wrapWidth * zoom : undefined,
    fontSize, fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontStyle: style.fontStyle,
    letterSpacing: (parseFloat(style.letterSpacing) || 0) * zoom,
    textTransform: style.textTransform, color: style.fill,
    halo: haloOf(style, zoom),
  };
}
