/**
 * The small pieces the style toolbar and the canvas settings share: colour swatches, pictures of line marks,
 * dashes and widths, and a pop-over. Every choice carries data-style and data-value, so tests and Claude can find it.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONTAINER_COLORS, type ContainerColor } from '../../domain/model';
import { endMark } from './look';
import { useDoc } from '../shared';

export const COLOR_NAMES = ['neutral', 'blue', 'violet', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'slate'] as const;
export const MARKS = ['none', 'arrow', 'open-arrow', 'diamond', 'filled-diamond', 'circle', 'crows-foot'] as const;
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
    <path d={run === 'curved' ? 'M3 19C7 4 17 20 21 5' : run === 'elbow' ? 'M3 19H12V5H21' : 'M4 19L20 5'} />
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
