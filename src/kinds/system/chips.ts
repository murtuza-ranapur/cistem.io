/**
 * The chips under a component's name: what its card says about it, and how they fit across the card.
 *
 * Which chips there are is read from the component's definition: every property that says how it is `said`
 * (src/core/model.ts) is a chip, by its type. Nothing here knows a component type or a property by name; a new
 * type, or a new property, gets its chip by saying so where it is defined (src/kinds/system/blueprints.ts).
 * Deterministic (no font metrics), so whatever lays cards out agrees with what is drawn.
 */
import type { PropertyDefinition } from '../../core/model';
import type { Kind, NodeData } from '../../domain/model';
import { componentProperties } from './index';

export type CardNode = Partial<NodeData> & { kind: Kind };

/** One thing said about a component: a plain phrase ("12 partitions"), or a label with its value ("key", "userId"). */
export interface Chip { label?: string; value: string; /** cut at its start: a path's end is what tells it apart */ keepEnd?: boolean; /** one of the things a chip before it counts */ counted?: boolean }
/** A chip where it is drawn. `cut` when its value is shortened; `labelW` is where a split chip's value starts. */
export interface PlacedChip { x: number; line: number; w: number; labelW: number; label?: string; text: string; full: string; cut: boolean; more?: boolean }

const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** What one property says, as its definition has it. */
function says(p: PropertyDefinition, n: Record<string, unknown>, open: boolean): (Chip | null)[] {
  const s = p.said!, v = n[p.name];
  if (s.when && !n[s.when]) return [];
  if (p.many && s.each) {
    // a list: how many, and its items. Opened, a card shows the list itself, so only the count is said.
    const items = Array.isArray(v) ? v as Record<string, unknown>[] : [];
    const item = (x: Record<string, unknown>, counted?: boolean): Chip => {
      const label = s.each!.label ? text(x[s.each!.label]) : '', value = text(x[s.each!.value]);
      return value ? { ...(label && { label }), value, ...(s.each!.keepEnd && { keepEnd: true }), ...(counted !== undefined && { counted }) } : { value: label };
    };
    const counts = s.unit && items.length ? { value: count(items.length, s.unit) } : null;
    if (s.all) return [items.length > 1 || open ? counts : null, ...(open ? [] : items.map(x => item(x, items.length > 1)))];
    return [items.length === 1 && !open ? item(items[0]) : counts];
  }
  if (p.many) return (Array.isArray(v) ? v : []).map(x => ({ value: s.names?.[String(x)] ?? String(x) }));
  if (p.type === 'yes-no') return [{ value: (v ? s.yes : s.no) ?? '' }];
  if (p.type === 'number') {
    if (typeof v !== 'number') return [];
    if (s.unit) return [v ? { value: count(v, s.unit) } : null];
    const value = s.percent ? `${Math.round(v * 100)}%` : String(v);
    return [s.label ? { label: s.label, value } : { value }];
  }
  const value = s.names?.[text(v)] ?? text(v);
  return [value ? (s.label ? { label: s.label, value } : { value }) : null];
}

/** A component's chips: what explains its load first, while load is shown, then the rest as its definition lists them. */
export function chipsOf(n: CardNode, { open = false, load = false } = {}): Chip[] {
  // what is said in full has its own place on the card (./cardText.ts)
  const said = componentProperties(n.kind).filter(p => p.said && !p.said.block), values = n as Record<string, unknown>;
  const first = load ? said.filter(p => p.said!.underLoad) : [], rest = said.filter(p => !p.said!.underLoad);
  return [...first, ...rest].flatMap(p => says(p, values, open)).filter((c): c is Chip => !!c?.value);
}

/** Whether a card has a line of chips at all, with load shown or not (so switching it moves nothing). */
export const hasChips = (n: CardNode, open: boolean) => [false, true].some(load => chipsOf(n, { open, load }).length > 0);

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
