/**
 * Markdown, as a type of property.
 *
 * Its value is read by the markdown parser the notes editor already uses (marked). Here each kind of thing the
 * parser finds is given the lines of words it says: a line for each paragraph, heading, list item and quote, with
 * what is bold, slanted, code or a link. What cannot be said on a line (a table, a code block, an image) is
 * named, not drawn.
 */
import * as z from 'zod';
import { marked, type Token, type Tokens } from 'marked';
import { hasWords, joinedRuns, type Capability, type SaidLine, type SaidRun } from '../core/properties';

/** How some words are said: what a run has besides its text. */
type Look = Omit<SaidRun, 'text'>;

const PLAIN: Look = {};
const BULLET = '• ';
const TICKED = '☑ ';
const UNTICKED = '☐ ';

// ---------- words within a line ----------

/** A paragraph's own line breaks are only spaces between words. */
function onOneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, ' ');
}

function words(text: string, look: Look): SaidRun[] {
  return [{ ...look, text }];
}

/** What each thing found within a line says. One with words inside it (bold, a link) says them its own way. */
const WITHIN_A_LINE: Record<string, (token: Token, look: Look) => SaidRun[]> = {
  text: (token, look) => (hasInner(token) ? runsOf(token.tokens, look) : words(onOneLine((token as Tokens.Text).text), look)),
  escape: (token, look) => words((token as Tokens.Escape).text, look),
  html: (token, look) => words((token as Tokens.HTML).text, look),
  strong: (token, look) => runsOf(inner(token), { ...look, bold: true }),
  em: (token, look) => runsOf(inner(token), { ...look, italic: true }),
  del: (token, look) => runsOf(inner(token), look),
  link: (token, look) => runsOf(inner(token), { ...look, link: true }),
  codespan: (token, look) => words((token as Tokens.Codespan).text, { ...look, code: true }),
  image: (_token, look) => words('image', { ...look, quiet: true }),
};

function inner(token: Token): Token[] {
  return (token as { tokens?: Token[] }).tokens ?? [];
}

function hasInner(token: Token): token is Token & { tokens: Token[] } {
  return inner(token).length > 0;
}

function runsOf(tokens: Token[], look: Look): SaidRun[] {
  return tokens.flatMap(token => WITHIN_A_LINE[token.type]?.(token, look) ?? []);
}

/** The tokens of one line of words, split where a line break was kept on purpose. */
function splitAtBreaks(tokens: Token[]): Token[][] {
  const lines: Token[][] = [[]];
  for (const token of tokens) {
    if (token.type === 'br') lines.push([]);
    else lines[lines.length - 1].push(token);
  }
  return lines;
}

function linesOf(tokens: Token[], look: Look = PLAIN): SaidLine[] {
  return splitAtBreaks(tokens).map(line => ({ runs: joinedRuns(runsOf(line, look)) }));
}

// ---------- the things a text is made of ----------

/** A line that stands for something that is not drawn on a line. */
function named(what: string): SaidLine[] {
  return [{ runs: [{ text: what, quiet: true }] }];
}

/** What a list item starts with: a tick box, its number, or a bullet. */
function leadOf(list: Tokens.List, item: Tokens.ListItem, index: number): string {
  if (item.task) return item.checked ? TICKED : UNTICKED;
  if (list.ordered) return `${Number(list.start) + index}. `;
  return BULLET;
}

/** An item's own words start with its lead; a list inside it follows as lines of its own. */
function itemLines(item: Tokens.ListItem, lead: string): SaidLine[] {
  const own = item.tokens.filter(token => token.type !== 'list').flatMap(blockLines);
  const listsInside = item.tokens.filter(token => token.type === 'list').flatMap(blockLines);
  const [first, ...rest] = own;
  if (!first) return listsInside;
  return [{ ...first, lead }, ...rest, ...listsInside];
}

/** A quote that opens with a callout's mark ("[!NOTE]") says the rest. */
function withoutCalloutMark(lines: SaidLine[]): SaidLine[] {
  const firstRun = lines[0]?.runs[0];
  if (firstRun) firstRun.text = firstRun.text.replace(/^\[![^\]]*\]\s*/, '');
  return lines;
}

/** What each thing a text is made of says, as lines. */
const BLOCKS: Record<string, (token: Token) => SaidLine[]> = {
  heading: token => linesOf(inner(token), { bold: true }),
  paragraph: token => linesOf(inner(token)),
  text: token => linesOf(hasInner(token) ? token.tokens : [token]),
  html: token => linesOf([{ ...token, type: 'text' } as Token]),
  list: token => (token as Tokens.List).items.flatMap((item, index) => itemLines(item, leadOf(token as Tokens.List, item, index))),
  blockquote: token => withoutCalloutMark(inner(token).flatMap(blockLines)),
  table: () => named('table'),
  code: () => named('code'),
};

function blockLines(token: Token): SaidLine[] {
  return BLOCKS[token.type]?.(token) ?? [];
}

/** Markdown as lines of words. Blank lines, and lines that say nothing, are left out. */
export function markdownLines(value: unknown): SaidLine[] {
  if (typeof value !== 'string') return [];
  return marked.lexer(value).flatMap(blockLines).filter(hasWords);
}

export const markdown: Capability = {
  type: 'markdown',
  called: 'text',
  schema: z.string(),
  lines: markdownLines,
};
