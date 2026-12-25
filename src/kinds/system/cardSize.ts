/**
 * How tall a component's card is, and how much of its list fits when it is opened. It depends on what the card
 * says (./chips.ts), so it is the kind's; what lays a system out (frames, Organise) is told it (./layout.ts).
 * Deterministic (no font metrics), so what lays cards out agrees with what is drawn.
 */
import { textExtra } from './cardText';
import { chipsExtra, hasChips, type CardNode } from './chips';
import { EXP, NODE_H, detailOf, endpointRowH, nodeWidthFor, topicFields, type Detail, type Table } from '../../domain/model';

/** The room NODE_H keeps under the name for a line of chips: 54 to 78. */
const CHIP_ROW = 24;
/**
 * How much taller a card's text makes it. The text takes the place of the line of chips on a card that has
 * none, so no empty line is left under it: such a card grows only by what the text needs past that room.
 */
export const textPush = (n: CardNode, w: number, open: boolean) => {
  const text = textExtra(n, w, open);
  return hasChips(n, open) ? text : Math.max(0, text - CHIP_ROW);
};

/** The line that ends a list too long for its card. */
export const MORE_H = 24;
/** How much of an opened card's list is drawn: that many items, of the last table that many columns, and what the rest is. */
export interface ListFit { items: number; /** columns shown of a first table too tall for the card by itself */ columns?: number; height: number; more: string }

const tableH = (t: Table, cols = t.columns?.length ?? 0) => EXP.tableHead + cols * EXP.row + EXP.tablePad;

/** What fits of a component's list on an opened card `w` wide, so that no row is drawn past the card's end. */
export function fitList(n: CardNode, w: number): ListFit {
  const room = EXP.max - NODE_H - textPush(n, w, true) - chipsExtra(n, w) - EXP.sectionPad * 2;
  /** Whole items of these heights, `gap` apart; when not all fit, the "more" line has its room too. */
  const whole = (heights: number[], gap: number) => {
    const upTo = (max: number) => { let h = 0, i = 0; for (; i < heights.length; i++) { const next = h + (i ? gap : 0) + heights[i]; if (next > max) break; h = next; } return { items: i, height: h }; };
    const all = upTo(room);
    return all.items === heights.length ? all : upTo(room - MORE_H);
  };
  const rest = (k: number, one: string) => (k ? `+${k} more ${k === 1 ? one : one + 's'}` : '');
  const done = (f: { items: number; height: number; columns?: number }, more: string): ListFit => ({ ...f, height: f.height + (more ? MORE_H : 0), more: more && `${more} in the details panel` });
  switch (detailOf(n)) {
    case 'tables': {
      const ts = n.tables ?? [], f = whole(ts.map(t => tableH(t)), EXP.tableGap);
      if (f.items || !ts.length) return done(f, rest(ts.length - f.items, 'table'));
      const columns = Math.floor((room - MORE_H - tableH(ts[0], 0)) / EXP.row);
      return done({ items: 1, columns, height: tableH(ts[0], columns) }, [rest(ts[0].columns.length - columns, 'column'), rest(ts.length - 1, 'table')].filter(Boolean).join(', '));
    }
    case 'endpoints': { const e = n.endpoints ?? [], f = whole(e.map(x => endpointRowH(x.path ?? '', w)), 0); return done(f, rest(e.length - f.items, 'endpoint')); }
    case 'topic': case 'message': {
      const fields = topicFields(n); if (!fields.length) break;
      const heights = fields.map(() => EXP.topicRow); heights[0] += EXP.topicHead;
      const f = whole(heights, 0); return done(f, rest(fields.length - f.items, 'field'));
    }
  }
  return { items: 0, height: 0, more: '' };
}

/** How far down an opened card's list starts: under its text and its chips. */
export const headExtra = (n: CardNode, w: number) => textPush(n, w, true) + chipsExtra(n, w);

/** A card's height: NODE_H and its text closed; open, as tall as its text, its chips and its list, up to EXP.max. */
export function nodeHeight(n: CardNode, detail: Detail | undefined): number {
  const w = nodeWidthFor(n, detail);
  if (detail !== 'expanded') return NODE_H + textPush(n, w, false);
  const list = fitList(n, w).height;
  return NODE_H + headExtra(n, w) + (list ? list + EXP.sectionPad * 2 : 0);
}
