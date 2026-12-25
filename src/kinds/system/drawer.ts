/**
 * What hangs below a card while load is shown: a drawer that fills as the component does, and says how full it is.
 * What it says is worked out from the component's load, never by its type, and fitted to the card's width here.
 * It is not part of the card's own height, so showing load moves no card; CARD_ROOM leaves it a place.
 */
import type { NodeResult } from '../../domain/engine';
import { fmt, fmtMs } from '../../lib/format';

/** How far it hangs below the card, how much narrower it is on each side, and the space inside its own sides. */
export const DRAWER = { h: 27, inset: 8, pad: 8 };

export interface DrawerSays {
  status: NodeResult['status'];
  /** How much of it is filled, 0 to 1. None: nothing limits this component, so there is nothing to fill. */
  fill?: number;
  /** Past its limit: requests fail (falling behind a queue is not that). */
  over: boolean;
  /** The one number (or word) that says it. */
  lead: string;
  /** What it means, longest first: the first that fits is shown. */
  rest: string[];
  latency?: string;
  /** All of it, for pointing at. */
  full: string;
}

const percent = (util: number, load: number) => (util < .01 && load > 0 ? '<1%' : util < 1 ? `${Math.min(99, Math.round(util * 100))}%` : util < 10 ? `${Math.round(util * 100)}%` : `${fmt(util)}×`);

/** `peak`: what a component that load starts from sends, in place of a result. */
export function drawerSays(r: NodeResult | undefined, peak?: number): DrawerSays | null {
  if (peak !== undefined) return { status: 'ok', over: false, lead: fmt(peak), rest: ['rps at peak', 'rps'], full: `Sends ${fmt(peak)} rps at peak` };
  if (!r) return null;
  const latency = fmtMs(r.lat), load = fmt(r.load), cap = fmt(r.cap), status = r.status;
  if (!Number.isFinite(r.cap)) return { status, over: false, lead: load, rest: ['rps'], latency, full: `${load} rps, ${latency}` };
  const of = `${load} of ${cap} rps`;
  if (r.lag) return { status, fill: 1, over: false, lead: 'Behind', rest: [`+${fmt(r.lag)} every second`, `+${fmt(r.lag)}/s`], full: `Falling behind: the backlog grows ${fmt(r.lag)} msg/s (${of})` };
  if (r.util < 1) return { status, fill: r.util, over: false, lead: percent(r.util, r.load), rest: [of, `${load} of ${cap}`], latency, full: `${of}, ${latency}` };
  const over = status === 'crit';
  if (!Number.isFinite(r.util)) return { status, fill: 1, over, lead: 'No capacity', rest: [`for ${load} rps`, ''], full: `No capacity for ${load} rps` };
  const extra = r.load - r.cap;
  return { status, fill: 1, over, lead: percent(r.util, r.load), rest: extra < 1 ? ['at its limit'] : [`${fmt(extra)} rps too many`, `${fmt(extra)} too many`], latency, full: `${of}, ${latency}` };
}

// reckoned, not measured, like a card's chips: a little over what the fonts need
const LEAD = 1.2, CLOCK = 12, GAP = 5;
const width = (s: string) => [...s].reduce((w, c) => w + (/[mM%]/.test(c) ? 9 : /[.,\s]/.test(c) ? 3.2 : 5.9), 0);
/** `gap`: between the lead and the rest. `clockX`: how far left of the drawer's right-hand text edge the clock's middle is. */
export interface PlacedDrawer { rest: string; gap: number; latency?: string; clockX: number; /** the room it all takes */ width: number }
/** What of it fits on a card `w` wide: the shorter words before the latency goes, the latency before the words do. */
export function fitDrawer(s: DrawerSays, w: number): PlacedDrawer {
  const room = w - 2 * (DRAWER.inset + DRAWER.pad), lead = width(s.lead) * LEAD, late = s.latency ? width(s.latency) : 0, clockX = late + CLOCK / 2;
  for (const latency of s.latency ? [s.latency, undefined] : [undefined])
    for (const rest of s.rest) {
      const all = lead + (rest ? GAP + width(rest) : 0) + (latency ? GAP + CLOCK + late : 0);
      if (all <= room) return { rest, gap: GAP, latency, clockX, width: all };
    }
  return { rest: '', gap: GAP, clockX, width: lead };
}
