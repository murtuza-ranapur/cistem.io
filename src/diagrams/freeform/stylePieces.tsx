/**
 * The small pieces the style toolbar and the canvas settings share: colour swatches, pictures of line marks,
 * dashes and widths, and a pop-over. Every choice carries data-style and data-value, so tests and Claude can find it.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONTAINER_COLORS, type ContainerColor } from '../../domain/model';
import { endMark } from './look';
import { useDoc } from '../shared';

export const COLOR_NAMES = ['neutral', 'blue', 'violet', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'slate'] as const;
export const MARKS = ['none', 'arrow', 'open-arrow', 'triangle', 'diamond', 'filled-diamond', 'circle', 'crows-foot'] as const;
export const words = (v: string) => (v.charAt(0).toUpperCase() + v.slice(1)).replace(/-/g, ' ');
const isExact = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
/** What a swatch shows: neutral is the paper itself; an exact colour is itself. */
export const swatchCss = (c: unknown) => { if (isExact(c)) return c; const p = CONTAINER_COLORS[c as ContainerColor]; return p ? `hsl(${p.h} ${p.s}% 55%)` : 'var(--panel)'; };

/**
 * The exact colours this diagram already uses, from its shapes and its canvas: offered beside the named ones,
 * so a colour picked once is one click away next time. Worked out, never stored a second time.
 */
function usedColours(): string[] {
  const doc = useDoc('freeform'), seen = new Set<string>();
  for (const style of [doc.style, ...doc.shapes.map(s => s.style)]) for (const v of Object.values(style ?? {})) if (isExact(v)) seen.add(v.toLowerCase());
  return [...seen].slice(0, 10);
}

/** A grid of colour swatches; `field` names what a pick sets (for tests). The last one picks any colour. */
export function Swatches({ field, value, pick }: { field: string; value: unknown; pick: (c: string) => void }) {
  const used = usedColours(), current = isExact(value) ? value.toLowerCase() : undefined;
  const swatch = (c: string, label: string) => (
    <button type="button" key={c} className={'sb-swatch' + ((current ?? value) === c ? ' on' : '')} data-style={field} data-value={c}
      title={label} aria-label={label} aria-pressed={(current ?? value) === c} style={{ '--sw': swatchCss(c) } as React.CSSProperties} onClick={() => pick(c)} />
  );
  return (
    <div className="sb-swatches">
      {COLOR_NAMES.map(c => swatch(c, words(c)))}
      {used.map(c => swatch(c, c))}
      <AnyColour field={field} value={current} pick={pick} />
    </div>
  );
}

/**
 * The browser's own colour picker. Only its final choice counts (the native "change" event, when the picker
 * closes): React's onChange fires on every move of the picker, which would make each one an undo step.
 */
function AnyColour({ field, value, pick }: { field: string; value?: string; pick: (c: string) => void }) {
  const input = useRef<HTMLInputElement>(null), latest = useRef(pick);
  latest.current = pick;
  useEffect(() => {
    const el = input.current; if (!el) return;
    const done = () => latest.current(el.value.toLowerCase());
    el.addEventListener('change', done);
    return () => el.removeEventListener('change', done);
  }, []);
  return (
    <label className="sb-swatch sb-custom" title="Any colour" aria-label="Any colour">
      <input ref={input} type="color" data-style={field} data-value="custom" defaultValue={value ?? '#ff8800'} />
    </label>
  );
}

/** A picture of a line ending in `kind`, pointing right (or left, for the start). */
export function MarkGlyph({ kind, start = false, width = 30 }: { kind: string; start?: boolean; width?: number }) {
  const tip = start ? { x: 3, y: 7 } : { x: width - 3, y: 7 }, from = start ? { x: width, y: 7 } : { x: 0, y: 7 };
  const m = endMark(kind, tip, from, 1.2);
  const stop = m?.back ? (start ? tip.x + m.back * 0.8 : tip.x - m.back * 0.8) : tip.x;
  return (
    <svg width={width} height="14" viewBox={`0 0 ${width} 14`} aria-hidden="true">
      <line x1={start ? stop : 1} y1="7" x2={start ? width - 1 : stop} y2="7" stroke="currentColor" strokeWidth="1.6" />
      {m && <path d={m.d} fill={m.filled ? 'currentColor' : 'var(--panel)'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />}
    </svg>
  );
}
export const DashGlyph = ({ dash, width = 1.8 }: { dash: string; width?: number }) => (
  <svg width="26" height="8" viewBox="0 0 26 8" aria-hidden="true">
    <line x1="2" y1="4" x2="24" y2="4" stroke="currentColor" strokeWidth={width} strokeLinecap="round"
      strokeDasharray={dash === 'dashed' ? '5 3.5' : dash === 'dotted' ? '0.1 4' : undefined} />
  </svg>
);
export const WidthGlyph = ({ width }: { width: string }) => <DashGlyph dash="solid" width={{ thin: 1, medium: 2, thick: 3.6 }[width] ?? 2} />;
/** A small square showing a fill mode. */
export const FillGlyph = ({ mode }: { mode: string }) => <span className={'sb-fill-glyph ' + mode} aria-hidden="true" />;

/** A row of buttons, one per choice. */
/** How a line runs, drawn small: straight, curved or elbow. */
export const RouteGlyph = ({ run }: { run: string }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={run === 'curved' ? 'M3 19C7 4 17 20 21 5' : run === 'elbow' ? 'M3 19H12V5H21' : run === 'smooth' ? 'M3 19C14 19 10 5 21 5' : 'M4 19L20 5'} />
  </svg>
);

export function Choices({ field, value, options, pick, glyph }: { field: string; value: unknown; options: readonly string[]; pick: (v: string) => void; glyph: (v: string) => ReactNode }) {
  return (
    <span className="sb-seg">
      {options.map(o => (
        <button type="button" key={o} data-style={field} data-value={o} className={value === o ? 'on' : ''} aria-pressed={value === o} title={words(o)} aria-label={words(o)} onClick={() => pick(o)}>{glyph(o)}</button>
      ))}
    </span>
  );
}

/** A button that opens a pop-over under it; a click anywhere else closes it. `opens` lists the fields inside (for tests). */
export function Popover({ label, opens, button, children, className = '' }: { label: string; opens: string; button: ReactNode; children: (close: () => void) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const at = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (ev: PointerEvent) => { if (!at.current?.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [open]);
  return (
    <span className={'sb-pop-at ' + className} ref={at}>
      <button type="button" className={'sb-btn' + (open ? ' on' : '')} data-opens={opens} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>{button}</button>
      {open && <div className="sb-pop" role="dialog" aria-label={label}>{children(() => setOpen(false))}</div>}
    </span>
  );
}

export const AlignGlyph = ({ align }: { align: string }) => (
  <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true"><path stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
    d={{ left: 'M1 2h12M1 6h8M1 10h10', centre: 'M1 2h12M3 6h8M2 10h10', right: 'M1 2h12M5 6h8M3 10h10' }[align]} /></svg>
);
/** Where a label sits, as a picture: a box with a bar inside it (top, middle, bottom) or outside it (above, below). */
export const PlaceGlyph = ({ at }: { at: string }) => {
  const y = { above: 1, top: 6.5, middle: 10, bottom: 13.5, below: 19 }[at] ?? 10;
  return (
    <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
      <rect x="2" y="4" width="14" height="12" rx="2" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.2" />
      <path d={`M5 ${y}h8`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};
/** Clean or by hand, as a picture: a square drawn straight or wobbly. */
export const LookGlyph = ({ look }: { look: string }) => (
  <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
    <path d={look === 'sketch' ? 'M3.5 3.2 C8 2.6 13 3.6 18.6 2.9 M18.2 2.5 C18.9 7 18.1 11 18.7 15.2 M18.9 14.8 C13 15.6 8 14.5 3.1 15.3 M3.4 15.6 C2.8 11 3.7 7 3 2.7' : 'M3 3h16v12H3z'}
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
/** How a hand-drawn shape is filled, as a picture. */
export const HatchGlyph = ({ fill }: { fill: string }) => {
  const lines = fill === 'hatch' ? 'M5 15L13 3M9 15L17 3M3 11L9 3M13 15L17 9' : fill === 'cross-hatch' ? 'M5 15L13 3M11 15L17 7M5 3L15 15M3 9L9 15' : fill === 'zigzag' ? 'M3 13L6 5L9 13L12 5L15 13L18 5' : '';
  return (
    <svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true">
      <rect x="2.5" y="2.5" width="17" height="13" rx="2" fill={fill === 'solid' ? 'currentColor' : 'none'} fillOpacity=".5" stroke="currentColor" strokeOpacity=".5" />
      {lines && <path d={lines} stroke="currentColor" strokeWidth="1.1" fill="none" />}
      {fill === 'dots' && [6, 11, 16].flatMap(x => [6, 11].map(y => <circle key={x + '-' + y} cx={x} cy={y} r="1.1" fill="currentColor" />))}
    </svg>
  );
};
