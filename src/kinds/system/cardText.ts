/**
 * The text a component's card says in full, under its name: its properties that are said as a block (its
 * description), wrapped to the card.
 *
 * Which properties, and how each reads as lines of words, come from the component's definition and from the
 * property's type (src/capabilities); nothing here knows a property by name or what markdown is. Lines are wrapped
 * by reckoned widths, never measured, so whatever lays cards out agrees with what is drawn.
 */
import { capabilities } from '../../capabilities';
import type { SaidLine, SaidRun } from '../../core/properties';
import { chipRoom, type CardNode } from './chips';
import { componentProperties } from './index';

/** A line is 14 high; a card that is closed says 4 lines, one that is opened 12; the rest is read in the details panel. */
export const TEXT = { line: 14, pad: 2, closed: 4, open: 12, top: 58 };
/**
 * Reckoned widths of a character of the card's 11px sans (IBM Plex Sans): for each, the widest of the characters
 * it is listed with, so a line is never drawn wider than it is reckoned. One not listed is reckoned as a capital.
 * Bold is a tenth wider; code is 10px mono, every character the same.
 */
const WIDTHS: [string, number][] = [
  [" ij'", 2.8], ['l.,;:!|', 3.2], ['frt()[]', 4], ['I-•/"', 4.6], ['csvyzxLJ?*', 5.6], ['abdeghknopquFTESZ_', 6.4],
  ['0123456789+=AKRCPVXY–', 7], ['wM—…', 9], ['mW@%☐☑', 10.2],
];
const OTHER = 7.8, BOLD = 1.1, CODE = 6.05;
const WIDTH = new Map(WIDTHS.flatMap(([chars, w]) => [...chars].map(c => [c, w] as const)));
function widthOf(r: SaidRun, text = r.text): number {
  if (r.code) return text.length * CODE;
  let w = 0; for (const c of text) w += WIDTH.get(c) ?? OTHER;
  return r.bold ? w * BOLD : w;
}

/** One drawn line: its runs, and how far in it starts (a wrapped list item lines up after its bullet). */
export interface TextLine { indent: number; runs: SaidRun[] }
/** A card's text as it is drawn, and how many lines all of it would take. */
export interface CardText { lines: TextLine[]; total: number }

const NONE: CardText = { lines: [], total: 0 };
const kept = new WeakMap<object, Map<string, CardText>>();

/** The text of a card `w` wide: every line of it, wrapped. */
function wrapped(n: CardNode, w: number): TextLine[] {
  const room = chipRoom(w), out: TextLine[] = [], values = n as Record<string, unknown>;
  for (const p of componentProperties(n.kind)) {
    if (!p.said?.block || values[p.name] === undefined || values[p.name] === '') continue;
    const said: SaidLine[] = capabilities[p.type]?.lines?.(values[p.name]) ?? String(values[p.name]).split('\n').filter(l => l.trim()).map(text => ({ runs: [{ text }] }));
    for (const line of said) {
      const lead: SaidRun | undefined = line.lead ? { text: line.lead } : undefined, indent = lead ? widthOf(lead) : 0;
      let now: TextLine = { indent: 0, runs: lead ? [lead] : [] }, used = indent;
      const next = () => { out.push(now); now = { indent, runs: [] }; used = indent; };
      const put = (r: SaidRun, text: string) => { const last = now.runs.at(-1); if (last && last !== lead && same(last, r)) last.text += text; else now.runs.push({ ...r, text }); used += widthOf(r, text); };
      for (const run of line.runs) {
        for (const word of run.text.split(/(\s+)/)) {
          if (!word) continue;
          const space = !word.trim();
          if (space) { if (used > indent && used + widthOf(run, ' ') <= room) put(run, ' '); continue; }
          if (used + widthOf(run, word) > room && used > indent) next();
          // a word wider than the card is cut where the card ends
          let rest = word;
          while (used + widthOf(run, rest) > room) {
            let k = 0, w = used;
            for (const c of rest) { const to = w + widthOf(run, c); if (to > room && k) break; w = to; k += c.length; }
            if (k >= rest.length) break;
            put(run, rest.slice(0, k)); rest = rest.slice(k); next();
          }
          put(run, rest);
        }
      }
      if (now.runs.length) out.push(now);
    }
  }
  for (const l of out) { const last = l.runs.at(-1); if (last) last.text = last.text.replace(/\s+$/, ''); }
  return out.filter(l => l.runs.some(r => r.text));
}
const same = (a: SaidRun, b: SaidRun) => !!a.bold === !!b.bold && !!a.italic === !!b.italic && !!a.code === !!b.code && !!a.link === !!b.link && !!a.quiet === !!b.quiet;

/** What a card says under its name: at most 4 lines closed and 12 opened. Cut short, its last line ends in "…". */
export function cardText(n: CardNode, w: number, open: boolean): CardText {
  let mine = kept.get(n);
  if (!mine) kept.set(n, mine = new Map());
  const key = `${w} ${open}`, had = mine.get(key);
  if (had) return had;
  const all = wrapped(n, w), limit = open ? TEXT.open : TEXT.closed;
  let made: CardText = NONE;
  if (all.length) {
    const lines = all.slice(0, limit);
    if (all.length > limit) {
      // the last line that is drawn says there is more
      const MORE: SaidRun = { text: ' …' };
      const last = { ...lines[limit - 1], runs: lines[limit - 1].runs.map(r => ({ ...r })) }, room = chipRoom(w) - last.indent - widthOf(MORE);
      let used = 0, full = false;
      last.runs = last.runs.flatMap(r => {
        if (full) return [];
        let text = '';
        for (const c of r.text) { const next = used + widthOf(r, c); if (next > room) { full = true; break; } text += c; used = next; }
        // cut between words where it can be
        if (full) text = text.replace(/\s*\S*$/, '') || text;
        return text ? [{ ...r, text }] : [];
      });
      const end = last.runs.at(-1); if (end) end.text = end.text.replace(/[\s.,;:]+$/, ''); last.runs.push(MORE);
      lines[limit - 1] = last;
    }
    made = { lines, total: all.length };
  }
  mine.set(key, made);
  return made;
}

/** How far a card's text pushes down what follows it. */
export function textExtra(n: CardNode, w: number, open: boolean): number {
  const k = cardText(n, w, open).lines.length;
  return k ? k * TEXT.line + TEXT.pad : 0;
}
/** Whether a card has more text than it says closed: then it can be opened, whatever else it holds. */
export const hasMoreText = (n: CardNode, w: number) => cardText(n, w, false).total > TEXT.closed;
