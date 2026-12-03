/**
 * The small pieces the style toolbar and the canvas settings share: colour swatches, pictures of line marks,
 * dashes and widths, and a pop-over. Every choice carries data-style and data-value, so tests and Claude can find it.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONTAINER_COLORS, type ContainerColor } from '../../domain/model';
import { endMark } from './look';

export const COLOR_NAMES = ['neutral', 'blue', 'violet', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'slate'] as const;
export const MARKS = ['none', 'arrow', 'open-arrow', 'diamond', 'filled-diamond', 'circle', 'crows-foot'] as const;
export const words = (v: string) => (v.charAt(0).toUpperCase() + v.slice(1)).replace(/-/g, ' ');
/** What a swatch shows: neutral is the paper itself. */
export const swatchCss = (c: unknown) => { const p = CONTAINER_COLORS[c as ContainerColor]; return p ? `hsl(${p.h} ${p.s}% 55%)` : 'var(--panel)'; };

/** A grid of colour swatches; `field` names what a pick sets (for tests). */
export function Swatches({ field, value, pick }: { field: string; value: unknown; pick: (c: string) => void }) {
  return (
    <div className="sb-swatches">
      {COLOR_NAMES.map(c => (
        <button type="button" key={c} className={'sb-swatch' + (value === c ? ' on' : '')} data-style={field} data-value={c}
          title={words(c)} aria-label={words(c)} aria-pressed={value === c} style={{ '--sw': swatchCss(c) } as React.CSSProperties} onClick={() => pick(c)} />
      ))}
    </div>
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
