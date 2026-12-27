/**
 * The text a component's card says in full, under its name: its properties that are said as a block (its
 * description), wrapped to the card.
 *
 * Which properties, and how each reads as lines of words, come from the component's definition and from the
 * property's type (src/capabilities); nothing here knows a property by name or what markdown is. Lines are wrapped
 * by reckoned widths, never measured, so whatever lays cards out agrees with what is drawn.
 *
 * Read it from the bottom: what a card says, built from the words above it.
 */
import { filter, flatMap, map, pipe, sumBy } from 'remeda';
import { capabilities } from '../../capabilities';
import type { PropertyDefinition } from '../../core/model';
import { hasWords, joinedRuns, type SaidLine, type SaidRun } from '../../core/properties';
import { rememberedPerObject } from '../../lib/remember';
import { wrapPieces } from '../../lib/wrap';
import { chipRoom as roomIn, type CardNode } from './chips';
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

const LETTER_WIDTH = new Map(LETTERS_BY_WIDTH.flatMap(([letters, width]) => [...letters].map(letter => [letter, width] as const)));

const letterWidth = (letter: string) => LETTER_WIDTH.get(letter) ?? UNLISTED_LETTER_WIDTH;

/** How wide a run is drawn: plain, bold or code. */
function widthOf(run: SaidRun): number {
  if (run.code) return run.text.length * CODE_LETTER_WIDTH;
  const plain = sumBy([...run.text], letterWidth);
  return run.bold ? plain * BOLD_FACTOR : plain;
}

// ---------- words ----------

const saying = (run: SaidRun, text: string): SaidRun => ({ ...run, text });
const isSpace = (run: SaidRun) => run.text.trim() === '';

/** A run as its words and the single spaces between them, each said the way the run is. */
function wordsOf(run: SaidRun): SaidRun[] {
  const pieces = run.text.split(/(\s+)/).filter(piece => piece !== '');
  return pieces.map(piece => saying(run, piece.trim() === '' ? ' ' : piece));
}

/** The longest start of a run that is no wider than `room` (at least one letter), and the rest of it. */
function cutToFit(run: SaidRun, room: number): { head: SaidRun; tail: SaidRun } | null {
  const letters = [...run.text];
  let count = 1;
  while (count < letters.length && widthOf(saying(run, letters.slice(0, count + 1).join(''))) <= room) count++;
  if (count >= letters.length) return null;
  return { head: saying(run, letters.slice(0, count).join('')), tail: saying(run, letters.slice(count).join('')) };
}

// ---------- wrapping ----------

/** One line of what a property says, wrapped: its lead (a bullet) starts the first line, and the rest line up after it. */
const wrapTo = (room: number) => (said: SaidLine): TextLine[] => {
  const lead: SaidRun | undefined = said.lead ? { text: said.lead } : undefined;
  const indent = lead ? widthOf(lead) : 0;
  const lines = wrapPieces(said.runs.flatMap(wordsOf), { room, startAt: indent, widthOf, isSpace, cutToFit });

  if (lead && lines.length === 0) return [{ indent: 0, runs: [lead] }];
  return lines.map((words, index) => {
    const isFirst = index === 0;
    const runs = joinedRuns(words);
    return isFirst && lead ? { indent: 0, runs: [lead, ...runs] } : { indent: isFirst ? 0 : indent, runs };
  });
};

function withoutSpaceAtTheEnd(line: TextLine): TextLine {
  const last = line.runs.at(-1);
  if (last) last.text = last.text.replace(/\s+$/, '');
  return line;
}

const saysSomething = (line: TextLine) => line.runs.some(run => run.text !== '');

// ---------- the whole text of a card ----------

const valueOf = (node: CardNode, property: PropertyDefinition) => (node as Record<string, unknown>)[property.name];
const isFilledIn = (value: unknown) => value !== undefined && value !== '';
const plainLines = (value: unknown): SaidLine[] => String(value).split('\n').map(text => ({ runs: [{ text }] })).filter(hasWords);

/** The lines a property's value says: as its type reads it (markdown), or one line for each line of plain text. */
function saidLinesOf(property: PropertyDefinition, value: unknown): SaidLine[] {
  const asItsTypeReadsIt = capabilities[property.type]?.lines;
  return asItsTypeReadsIt ? asItsTypeReadsIt(value) : plainLines(value);
}

/** The property a card's text is typed as: the first of its component's properties that is said as a block. */
export const blockPropertyOf = (node: CardNode): string | undefined =>
  componentProperties(node.kind).find(property => property.said?.block)?.name;

/** What the component's block properties say, one after another. */
const blockLinesOf = (node: CardNode): SaidLine[] => pipe(
  componentProperties(node.kind),
  filter(property => !!property.said?.block && isFilledIn(valueOf(node, property))),
  flatMap(property => saidLinesOf(property, valueOf(node, property))),
);

/** The text of a card: every line of it, wrapped to the card's width. */
const wrappedText = (node: CardNode, cardWidth: number): TextLine[] => pipe(
  blockLinesOf(node),
  flatMap(wrapTo(roomIn(cardWidth))),
  map(withoutSpaceAtTheEnd),
  filter(saysSomething),
);

// ---------- cutting it short ----------

/** What ends the last line that is drawn, when there is more text than the card shows. */
const MORE: SaidRun = { text: ' …' };

const backToWholeWords = (text: string) => text.replace(/\s*\S*$/, '') || text;
const withoutPunctuationAtTheEnd = (text: string) => text.replace(/[\s.,;:]+$/, '');

/** As many of the runs as fit in `room`, the last of them cut between words where it can be. */
function runsThatFit(runs: SaidRun[], room: number): SaidRun[] {
  const [first, ...rest] = runs;
  if (!first) return [];
  if (widthOf(first) <= room) return [first, ...runsThatFit(rest, room - widthOf(first))];
  const start = cutToFit(first, room)?.head ?? first;
  const fitsAtAll = widthOf(saying(first, [...first.text][0] ?? '')) <= room;
  return fitsAtAll ? [saying(first, backToWholeWords(start.text))] : [];
}

/** A line made short enough to end in the mark that says there is more. */
function endingIn(more: SaidRun, line: TextLine, lineRoom: number): TextLine {
  const runs = runsThatFit(line.runs, lineRoom - line.indent - widthOf(more)).filter(run => run.text !== '');
  const last = runs.at(-1);
  const tidied = last ? [...runs.slice(0, -1), saying(last, withoutPunctuationAtTheEnd(last.text))] : runs;
  return { ...line, runs: [...tidied, more] };
}

/** The first `limit` lines; when there are more, the last of them says so. */
function showAtMost(limit: number, lines: TextLine[], lineRoom: number): TextLine[] {
  if (lines.length <= limit) return lines;
  const shown = lines.slice(0, limit);
  return [...shown.slice(0, -1), endingIn(MORE, shown[limit - 1], lineRoom)];
}

// ---------- what a card says ----------

const linesFor = (open: boolean) => (open ? TEXT.open : TEXT.closed);
const remembered = rememberedPerObject<CardText>();

/** What a card says under its name: at most 4 lines closed and 12 opened. Cut short, its last line ends in "…". */
export const cardText = (node: CardNode, cardWidth: number, open: boolean): CardText =>
  remembered(node, `${cardWidth} ${open}`, () => {
    const all = wrappedText(node, cardWidth);
    return { lines: showAtMost(linesFor(open), all, roomIn(cardWidth)), total: all.length };
  });

/** How far a card's text pushes down what follows it. */
export function textExtra(node: CardNode, cardWidth: number, open: boolean): number {
  const lineCount = cardText(node, cardWidth, open).lines.length;
  return lineCount ? lineCount * TEXT.line + TEXT.pad : 0;
}

/** Whether a card has more text than it says closed: then it can be opened, whatever else it holds. */
export const hasMoreText = (node: CardNode, cardWidth: number) => cardText(node, cardWidth, false).total > TEXT.closed;
