/**
 * What a component's card says, and how tall it is: the chips under its name, and how much of its list fits when it
 * is opened. Deterministic (no font metrics), so whatever lays cards out agrees with what is drawn.
 *
 * A chip is for something decided about the component (its key, its tables). The numbers the load model assumes stay
 * off the card, and the one that explains its load bar joins in front while load is shown.
 */
import { EXP, NODE_H, behaviourOf, detailOf, endpointRowH, isSource, nodeWidthFor, topicFields, type Detail, type Kind, type NodeData, type Table } from './model';

type CardNode = Partial<NodeData> & { kind: Kind };

/** One thing said about a component: a plain phrase ("12 partitions"), or a label with its value ("key", "userId"). */
export interface Chip { label?: string; value: string; /** cut at its start: a path's end is what tells it apart */ keepEnd?: boolean; /** one of the things a chip before it counts */ counted?: boolean }
/** A chip where it is drawn. `cut` when its value is shortened; `labelW` is where a split chip's value starts. */
export interface PlacedChip { x: number; line: number; w: number; labelW: number; label?: string; text: string; full: string; cut: boolean; more?: boolean }

const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** What a kind calls its copies, where it is not the usual word. */
const COPIES: Record<string, [string, string]> = { flink: ['slot', 'slots'], mongodb: ['secondary', 'secondaries'] };

/** The one number behind a component's load bar, for the kinds whose bar needs explaining. */
function loadChip(n: CardNode): Chip | null {
  switch (behaviourOf(n)) {
    case 'scaled': return n.instances ? { value: count(n.instances, ...(COPIES[n.kind] ?? ['instance', 'instances'])) } : null;
    case 'store': return n.replicas ? { value: count(n.replicas, ...(COPIES[n.kind] ?? ['replica', 'replicas'])) } : null;
    case 'cache': return typeof n.hitRatio === 'number' ? { label: 'hits', value: `${Math.round(n.hitRatio * 100)}%` } : null;
    default: return null;
  }
}

/** A component's chips, the most useful first. An opened card leaves out what its list says anyway. */
export function chipsOf(n: CardNode, { open = false, load = false } = {}): Chip[] {
  const out: (Chip | null)[] = [load ? loadChip(n) : null];
  if (isSource(n)) out.push(...(n.platforms ?? []).map(p => ({ value: ({ web: 'Web', app: 'App' } as Record<string, string>)[p] ?? p })));
  else switch (detailOf(n)) {
    case 'endpoints': {
      const e = n.endpoints ?? [];
      if (e.length === 1 && !open) out.push(e[0].path ? { label: e[0].method, value: e[0].path, keepEnd: true } : { value: e[0].method });
      else if (e.length) out.push({ value: count(e.length, 'endpoint') });
      break;
    }
    case 'tables': {
      const t = n.tables ?? [];
      if (t.length > 1 || (t.length && open)) out.push({ value: count(t.length, 'table') });
      if (!open) out.push(...t.map(x => ({ value: x.name, counted: t.length > 1 })));
      break;
    }
    case 'topic':
      out.push(n.partitions ? { value: count(n.partitions, 'partition') } : null, n.key ? { label: 'key', value: n.key } : null, n.cluster ? { label: 'cluster', value: n.cluster } : null);
      break;
    case 'message':
      out.push({ value: n.fifo ? 'FIFO' : 'standard' }, n.fifo && n.key ? { label: 'group', value: n.key } : null);
      break;
    default: if (typeof n.eviction === 'string' && n.eviction) out.push({ label: 'eviction', value: n.eviction });
  }
  return out.filter((c): c is Chip => !!c?.value);
}

/** Reckoned widths: a character of a plain chip, a label and a (monospace) value, and the room round them. */
const CHAR = 5.4, LABEL_CHAR = 4.8, CAPITAL = 6.2, VALUE_CHAR = 6.05, PAD = 7, INNER = 5, GAP = 5;
/** How far down each further line of chips is. */
export const CHIP_LINE = 20;
/** The fewest characters of a value worth showing; with less room the chip folds into "+N" instead. */
const MIN_VALUE = 6;

const labelWidth = (c: Chip) => (c.label ? PAD + [...c.label].reduce((w, ch) => w + (/[A-Z]/.test(ch) ? CAPITAL : LABEL_CHAR), 0) + INNER : 0);
const chipWidth = (c: Chip, chars: number) => (c.label ? labelWidth(c) + INNER + chars * VALUE_CHAR + PAD : PAD * 2 + chars * CHAR);
const moreWidth = (n: number) => PAD * 2 + `+${n}`.length * CHAR;

/** One chip in at most `room`; null when too little of it would be left. `must`: shown however little is left. */
function fit(c: Chip, room: number, must: boolean): Omit<PlacedChip, 'x' | 'line'> | null {
  const whole = chipWidth(c, c.value.length), base = { labelW: labelWidth(c), label: c.label, full: c.label ? `${c.label} ${c.value}` : c.value };
  if (whole <= room) return { ...base, w: whole, text: c.value, cut: false };
  const chars = Math.floor((room - chipWidth(c, 0)) / (c.label ? VALUE_CHAR : CHAR));
  if (!must && (!c.label || chars < MIN_VALUE)) return null;
  const keep = Math.max(1, chars - 1), text = c.keepEnd ? '…' + c.value.slice(-keep) : c.value.slice(0, keep) + '…';
  return { ...base, w: chipWidth(c, text.length), text, cut: true };
}

/**
 * Chips laid out across `room`. Closed, they keep to one line: a value too long for it is cut (never its label), and
 * what is left over folds into a "+N". Open, they take the lines they need and nothing folds.
 */
export function placeChips(chips: Chip[], room: number, open = false): PlacedChip[] {
  const out: PlacedChip[] = [];
  let x = 0, line = 0;
  for (let i = 0; i < chips.length; i++) {
    const left = chips.length - i - 1;
    if (open) {
      if (x && x + chipWidth(chips[i], chips[i].value.length) > room) { x = 0; line++; }
      const c = fit(chips[i], room - x, true)!;
      out.push({ ...c, x, line }); x += c.w + GAP;
      continue;
    }
    const counts = !!chips[i + 1]?.counted && !chips[i].counted;   // "12 tables": with no room for a name, it stands alone
    const c = fit(chips[i], room - x - (left && !counts ? GAP + moreWidth(left) : 0), i === 0);
    if (!c) {
      if (chips[i].counted && !chips[i - 1]?.counted) break;
      const text = `+${left + 1}`;
      out.push({ x, line, w: moreWidth(left + 1), labelW: 0, text, full: chips.slice(i).map(k => (k.label ? `${k.label} ${k.value}` : k.value)).join(', '), cut: false, more: true });
      break;
    }
    out.push({ ...c, x, line }); x += c.w + GAP;
  }
  return out;
}

/** The room chips have on a card `w` wide. */
export const chipRoom = (w: number) => w - 24;
/** How much further down an opened card's list starts, for chips on more than one line (with load shown or not, so switching it moves nothing). */
export function chipsExtra(n: CardNode, w: number): number {
  const lines = [false, true].map(load => placeChips(chipsOf(n, { open: true, load }), chipRoom(w), true).at(-1)?.line ?? 0);
  return Math.max(...lines) * CHIP_LINE;
}

/** The line that ends a list too long for its card. */
export const MORE_H = 24;
/** How much of an opened card's list is drawn: that many items, of the last table that many columns, and what the rest is. */
export interface ListFit { items: number; /** columns shown of a first table too tall for the card by itself */ columns?: number; height: number; more: string }

const tableH = (t: Table, cols = t.columns?.length ?? 0) => EXP.tableHead + cols * EXP.row + EXP.tablePad;

/** What fits of a component's list on an opened card `w` wide, so that no row is drawn past the card's end. */
export function fitList(n: CardNode, w: number): ListFit {
  const room = EXP.max - NODE_H - chipsExtra(n, w) - EXP.sectionPad * 2;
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

/** A card's height: NODE_H closed; open, as tall as its chips and its list, up to EXP.max. */
export function nodeHeight(n: CardNode, detail: Detail | undefined): number {
  if (detail !== 'expanded') return NODE_H;
  const w = nodeWidthFor(n, detail), list = fitList(n, w).height;
  return NODE_H + chipsExtra(n, w) + (list ? list + EXP.sectionPad * 2 : 0);
}
