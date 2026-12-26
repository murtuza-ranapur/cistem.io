/**
 * The text a component's card says in full, under its name: its properties that are said as a block (its
 * description), wrapped to the card.
 *
 * Which properties, and how each reads as lines of words, come from the component's definition and from the
 * property's type (src/capabilities); nothing here knows a property by name or what markdown is. Lines are wrapped
 * by reckoned widths, never measured, so whatever lays cards out agrees with what is drawn.
 *
 * In order: how wide letters are, wrapping one line, the whole text of a card, cutting it short, and what the
 * card's size needs to know.
 */
import { capabilities } from '../../capabilities';
import type { PropertyDefinition } from '../../core/model';
import type { SaidLine, SaidRun } from '../../core/properties';
import { chipRoom, type CardNode } from './chips';
import { componentProperties } from './index';

/** A line is 14 high; a card that is closed says 4 lines, one that is opened 12; the rest is read in the details panel. */
export const TEXT = { line: 14, pad: 2, closed: 4, open: 12, top: 58 };

/** One drawn line: its runs, and how far in it starts (a wrapped list item lines up after its bullet). */
export interface TextLine { indent: number; runs: SaidRun[] }
/** A card's text as it is drawn, and how many lines all of it would take. */
export interface CardText { lines: TextLine[]; total: number }

// ---------- how wide letters are ----------

/**
 * Reckoned widths of a character of the card's 11px sans (IBM Plex Sans): for each, the widest of the characters
 * it is listed with, so a line is never drawn wider than it is reckoned.
 */
const LETTERS_BY_WIDTH: [letters: string, width: number][] = [
  [" ij'", 2.8], ['l.,;:!|', 3.2], ['frt()[]', 4], ['I-•/"', 4.6], ['csvyzxLJ?*', 5.6], ['abdeghknopquFTESZ_', 6.4],
  ['0123456789+=AKRCPVXY–', 7], ['wM—…', 9], ['mW@%☐☑', 10.2],
];
/** A character that is not listed is reckoned as a wide capital. */
const UNLISTED_LETTER_WIDTH = 7.8;
/** Bold letters are a tenth wider. */
const BOLD_FACTOR = 1.1;
/** Code is 10px mono: every character is as wide as the next. */
const CODE_LETTER_WIDTH = 6.05;

const LETTER_WIDTH = new Map<string, number>();
for (const [letters, width] of LETTERS_BY_WIDTH) {
  for (const letter of letters) LETTER_WIDTH.set(letter, width);
}

/** How wide `text` is drawn in the look of `run` (plain, bold or code). */
function widthOf(run: SaidRun, text = run.text): number {
  if (run.code) return text.length * CODE_LETTER_WIDTH;
  let width = 0;
  for (const letter of text) width += LETTER_WIDTH.get(letter) ?? UNLISTED_LETTER_WIDTH;
  return run.bold ? width * BOLD_FACTOR : width;
}

function sameLook(a: SaidRun, b: SaidRun): boolean {
  return !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.code === !!b.code && !!a.link === !!b.link && !!a.quiet === !!b.quiet;
}

// ---------- wrapping one line ----------

/**
 * Lays words out in lines no wider than `room`. The first line starts with `lead` (a list's bullet) when there
 * is one, and the lines after it start `indent` in, so they line up after the bullet.
 */
class LineWrapper {
  private readonly lines: TextLine[] = [];
  private current: TextLine;
  private used: number;

  constructor(private readonly room: number, private readonly indent: number, private readonly lead?: SaidRun) {
    this.current = { indent: 0, runs: lead ? [lead] : [] };
    this.used = indent;
  }

  /** A space between words: never at the start of a line, and dropped where the line is full. */
  addSpace(run: SaidRun): void {
    if (this.lineIsEmpty()) return;
    if (!this.fits(run, ' ')) return;
    this.append(run, ' ');
  }

  /** A word goes on the next line when this one has no room for it. One wider than a whole line is cut. */
  addWord(run: SaidRun, word: string): void {
    if (!this.fits(run, word) && !this.lineIsEmpty()) this.startNewLine();

    let rest = word;
    while (!this.fits(run, rest)) {
      const count = this.lettersThatFit(run, rest);
      if (count >= rest.length) break;
      this.append(run, rest.slice(0, count));
      rest = rest.slice(count);
      this.startNewLine();
    }
    this.append(run, rest);
  }

  finish(): TextLine[] {
    if (this.current.runs.length) this.lines.push(this.current);
    return this.lines;
  }

  private lineIsEmpty(): boolean {
    return this.used <= this.indent;
  }

  private fits(run: SaidRun, text: string): boolean {
    return this.used + widthOf(run, text) <= this.room;
  }

  /** How many letters of `text` go on this line: as many as fit, and at least one. */
  private lettersThatFit(run: SaidRun, text: string): number {
    let count = 0;
    let width = this.used;
    for (const letter of text) {
      const widthWithLetter = width + widthOf(run, letter);
      const isFirstLetter = count === 0;
      if (widthWithLetter > this.room && !isFirstLetter) break;
      width = widthWithLetter;
      count += letter.length;
    }
    return count;
  }

  /** Adds text to the line: onto its last run when that looks the same, else as a run of its own. */
  private append(run: SaidRun, text: string): void {
    const last = this.current.runs.at(-1);
    const joinsLast = last !== undefined && last !== this.lead && sameLook(last, run);
    if (joinsLast) last.text += text;
    else this.current.runs.push({ ...run, text });
    this.used += widthOf(run, text);
  }

  private startNewLine(): void {
    this.lines.push(this.current);
    this.current = { indent: this.indent, runs: [] };
    this.used = this.indent;
  }
}

/** A run's text as words and the spaces between them, in order. */
function wordsAndSpaces(text: string): string[] {
  return text.split(/(\s+)/).filter(piece => piece !== '');
}

function isSpace(piece: string): boolean {
  return piece.trim() === '';
}

/** One line of what a property says, wrapped into as many drawn lines as it needs. */
function wrapLine(said: SaidLine, room: number): TextLine[] {
  const lead: SaidRun | undefined = said.lead ? { text: said.lead } : undefined;
  const indent = lead ? widthOf(lead) : 0;
  const wrapper = new LineWrapper(room, indent, lead);

  for (const run of said.runs) {
    for (const piece of wordsAndSpaces(run.text)) {
      if (isSpace(piece)) wrapper.addSpace(run);
      else wrapper.addWord(run, piece);
    }
  }
  return wrapper.finish();
}

// ---------- the whole text of a card ----------

/** The lines a property's value says: as its type reads it (markdown), or one line for each line of plain text. */
function saidLinesOf(property: PropertyDefinition, value: unknown): SaidLine[] {
  const asItsTypeReadsIt = capabilities[property.type]?.lines;
  if (asItsTypeReadsIt) return asItsTypeReadsIt(value);
  const plainLines = String(value).split('\n').filter(line => line.trim());
  return plainLines.map(text => ({ runs: [{ text }] }));
}

/** What the component's block properties say, one after another. */
function blockLinesOf(node: CardNode): SaidLine[] {
  const values = node as Record<string, unknown>;
  const lines: SaidLine[] = [];
  for (const property of componentProperties(node.kind)) {
    const value = values[property.name];
    const isSaidHere = property.said?.block && value !== undefined && value !== '';
    if (isSaidHere) lines.push(...saidLinesOf(property, value));
  }
  return lines;
}

function withoutSpaceAtTheEnd(line: TextLine): TextLine {
  const last = line.runs.at(-1);
  if (last) last.text = last.text.replace(/\s+$/, '');
  return line;
}

function hasWords(line: TextLine): boolean {
  return line.runs.some(run => run.text !== '');
}

/** The text of a card `cardWidth` wide: every line of it, wrapped. */
function wrappedText(node: CardNode, cardWidth: number): TextLine[] {
  const room = chipRoom(cardWidth);
  const lines = blockLinesOf(node).flatMap(said => wrapLine(said, room));
  return lines.map(withoutSpaceAtTheEnd).filter(hasWords);
}

// ---------- cutting it short ----------

/** What ends the last line that is drawn, when there is more text than the card shows. */
const MORE: SaidRun = { text: ' …' };

/** As much of a run as fits in `room`, cut between words where it can be, and whether it had to be cut. */
function startOfRun(run: SaidRun, room: number): { text: string; cut: boolean } {
  let text = '';
  let width = 0;
  for (const letter of run.text) {
    const widthWithLetter = width + widthOf(run, letter);
    if (widthWithLetter > room) return { text: backToWholeWords(text), cut: true };
    text += letter;
    width = widthWithLetter;
  }
  return { text, cut: false };
}

/** Text without the part-word it ends in; all of it, when it is one part-word. */
function backToWholeWords(text: string): string {
  return text.replace(/\s*\S*$/, '') || text;
}

/** A line made short enough to end in the mark that says there is more. */
function endingInMore(line: TextLine, lineRoom: number): TextLine {
  let room = lineRoom - line.indent - widthOf(MORE);
  const runs: SaidRun[] = [];
  for (const run of line.runs) {
    const start = startOfRun(run, room);
    if (start.text) runs.push({ ...run, text: start.text });
    if (start.cut) break;
    room -= widthOf(run);
  }
  const last = runs.at(-1);
  if (last) last.text = last.text.replace(/[\s.,;:]+$/, '');
  return { ...line, runs: [...runs, MORE] };
}

/** The first `limit` lines; when there are more, the last of them says so. */
function shownLines(all: TextLine[], limit: number, lineRoom: number): TextLine[] {
  if (all.length <= limit) return all;
  const shown = all.slice(0, limit);
  shown[limit - 1] = endingInMore(shown[limit - 1], lineRoom);
  return shown;
}

// ---------- what a card says ----------

/** What has been worked out for a card already, by its width and whether it is open. A changed card is a new object. */
const remembered = new WeakMap<object, Map<string, CardText>>();

function rememberedFor(node: CardNode): Map<string, CardText> {
  let forNode = remembered.get(node);
  if (!forNode) {
    forNode = new Map();
    remembered.set(node, forNode);
  }
  return forNode;
}

/** What a card says under its name: at most 4 lines closed and 12 opened. Cut short, its last line ends in "…". */
export function cardText(node: CardNode, cardWidth: number, open: boolean): CardText {
  const forNode = rememberedFor(node);
  const key = `${cardWidth} ${open}`;
  const known = forNode.get(key);
  if (known) return known;

  const all = wrappedText(node, cardWidth);
  const limit = open ? TEXT.open : TEXT.closed;
  const text = { lines: shownLines(all, limit, chipRoom(cardWidth)), total: all.length };
  forNode.set(key, text);
  return text;
}

/** How far a card's text pushes down what follows it. */
export function textExtra(node: CardNode, cardWidth: number, open: boolean): number {
  const lineCount = cardText(node, cardWidth, open).lines.length;
  return lineCount ? lineCount * TEXT.line + TEXT.pad : 0;
}

/** Whether a card has more text than it says closed: then it can be opened, whatever else it holds. */
export function hasMoreText(node: CardNode, cardWidth: number): boolean {
  return cardText(node, cardWidth, false).total > TEXT.closed;
}
