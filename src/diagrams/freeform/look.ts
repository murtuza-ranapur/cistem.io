/**
 * How a drawn style looks on screen: named values turned into SVG paint, widths, dashes and fonts.
 * "neutral" is the theme's own colour for the thing, so a shape nobody styled looks as it always has.
 * Colours follow light and dark mode through the theme's lightness (--pal-l).
 */
import type { Point } from '../../core/model';
import type { Style } from '../../core/style';
import { CONTAINER_COLORS, type ContainerColor } from '../../domain/model';

const hue = (c: unknown) => CONTAINER_COLORS[c as ContainerColor];
/** An exact colour (#rrggbb), used as it is: it doesn't change with the theme. */
const exact = (c: unknown): string | undefined => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined;

export function fillPaint(style: Style): string {
  // a kind that takes no fill (text) has nothing drawn inside; still there to click on
  if (style.fillColor === undefined || style.fillMode === 'outline') return 'transparent';
  const x = exact(style.fillColor);
  if (x) return style.fillMode === 'solid' ? x : x + '29';         // a tint is the colour at 16%
  const p = hue(style.fillColor);
  if (!p) return style.fillMode === 'solid' ? 'var(--panel-2)' : 'var(--panel)';
  // solid is a light shade in a light theme and a dark one in a dark theme, so a label on it stays readable
  return style.fillMode === 'solid' ? `hsl(${p.h} ${p.s}% var(--solid-l))` : `hsl(${p.h} ${p.s}% 55% / .16)`;
}
/**
 * A shaded face (a cylinder's top) is drawn over the shape's own fill with this: a thin veil of --shade, which
 * is dark in a light theme and light in a dark one. So the face is the same step off the fill whatever colour,
 * mode or theme, and with no fill it is a faint shade of its own.
 */
export const SHADE = 'color-mix(in srgb, var(--shade) 11%, transparent)';
/** A shaded face drawn by hand: its hatching is the fill colour a step toward --shade. */
export const sketchShadePaint = (style: Style): string => `color-mix(in srgb, ${fillPaint({ ...style, fillMode: 'solid' })}, var(--shade) 16%)`;
export function linePaint(style: Style, isLine = false): string {
  if (style.lineColor === undefined) return 'none';               // a kind that takes no border (text)
  const x = exact(style.lineColor); if (x) return x;
  const p = hue(style.lineColor);
  return p ? `hsl(${p.h} ${p.s}% var(--pal-l))` : isLine ? 'var(--edge)' : 'var(--node-line)';
}
export function textPaint(style: Style, fallback = 'var(--fg)'): string {
  const x = exact(style.textColor); if (x) return x;
  const p = hue(style.textColor);
  return p ? `hsl(${p.h} ${p.s}% var(--pal-l))` : fallback;
}
export const lineWidth = (style: Style, isLine = false): number =>
  ({ thin: isLine ? 1 : 0.75, medium: isLine ? 1.5 : 1.25, thick: isLine ? 3 : 2.5 } as Record<string, number>)[style.lineWidth as string] ?? 1.25;
export const lineDash = (style: Style, width: number): string | undefined =>
  style.lineDash === 'dashed' ? `${6 + width} ${4 + width}` : style.lineDash === 'dotted' ? `0.1 ${2.5 + width * 1.5}` : undefined;

const FONTS: Record<string, string> = {
  sans: '"IBM Plex Sans", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
  // shipped with the app (Comic Neue and Caveat, both free fonts), so they look the same on every computer
  comic: '"Comic Sans MS", "Comic Neue", cursive',
  hand: '"Caveat", "Segoe Print", "Bradley Hand", cursive',
};
const SIZES: Record<string, number> = { small: 11, medium: 13, large: 17, 'x-large': 22, huge: 30 };
/** Handwriting runs small: drawn a size up so it reads like the others. */
const SCALE: Record<string, number> = { hand: 1.3 };

/** The SVG attributes for a label in this style. */
export function textLook(style: Style, fallback?: string) {
  return {
    fill: textPaint(style, fallback), fontFamily: FONTS[style.font as string] ?? FONTS.sans, fontSize: Math.round((SIZES[style.textSize as string] ?? 13) * (SCALE[style.font as string] ?? 1)),
    fontWeight: style.bold ? 700 : 500, fontStyle: style.italic ? 'italic' : 'normal',
  };
}
/** The same, as a canvas font string, for measuring a label. */
export const fontOf = (style: Style) => { const t = textLook(style); return `${t.fontStyle} ${t.fontWeight} ${t.fontSize}px ${t.fontFamily}`; };
export const lineHeightOf = (style: Style) => Math.round(textLook(style).fontSize * 1.4);

/** Where a label sits across its content area, and how it is anchored there. */
export function alignAt(style: Style, left: number, right: number): { x: number; anchor: 'start' | 'middle' | 'end' } {
  if (style.align === 'left') return { x: left, anchor: 'start' };
  if (style.align === 'right') return { x: right, anchor: 'end' };
  return { x: (left + right) / 2, anchor: 'middle' };
}

/**
 * The mark at one end of a line, pointing at `tip` from `from`: its path, whether it is filled, and how far back
 * the line should stop so it doesn't poke through. Sizes grow a little with the line's width.
 */
/** How far back along the line an end mark reaches: an arrowhead's length, a diamond's, a circle's width. */
export function markLength(kind: unknown, width: number): number {
  if (!kind || kind === 'none') return 0;
  const s = 9 + width * 1.5;
  return kind === 'diamond' || kind === 'filled-diamond' ? s * 1.4 : kind === 'circle' ? 2 * s / 2.6 : s;
}

export function endMark(kind: unknown, tip: Point, from: Point, width: number): { d: string; filled: boolean; back: number } | null {
  if (!kind || kind === 'none') return null;
  const len = Math.hypot(tip.x - from.x, tip.y - from.y) || 1, ux = (tip.x - from.x) / len, uy = (tip.y - from.y) / len;
  const s = 9 + width * 1.5;
  // a point `a` back along the line and `b` out to its side
  const at = (a: number, b: number) => `${(tip.x - ux * a - uy * b).toFixed(2)} ${(tip.y - uy * a + ux * b).toFixed(2)}`;
  switch (kind) {
    case 'arrow': return { d: `M ${at(0, 0)} L ${at(s, s / 2.4)} L ${at(s, -s / 2.4)} Z`, filled: true, back: s * 0.8 };
    case 'open-arrow': return { d: `M ${at(s, s / 2.2)} L ${at(0, 0)} L ${at(s, -s / 2.2)}`, filled: false, back: 0 };
    // a hollow, closed arrowhead: "extends" and "implements" on a class diagram. The line stops at its base.
    case 'triangle': return { d: `M ${at(0, 0)} L ${at(s, s / 1.9)} L ${at(s, -s / 1.9)} Z`, filled: false, back: s };
    case 'diamond': return { d: `M ${at(0, 0)} L ${at(s * 0.7, s / 2.6)} L ${at(s * 1.4, 0)} L ${at(s * 0.7, -s / 2.6)} Z`, filled: false, back: s * 1.4 };
    case 'filled-diamond': return { d: `M ${at(0, 0)} L ${at(s * 0.7, s / 2.6)} L ${at(s * 1.4, 0)} L ${at(s * 0.7, -s / 2.6)} Z`, filled: true, back: s * 1.4 };
    case 'circle': { const r = s / 2.6; return { d: `M ${at(0, 0)} A ${r} ${r} 0 1 1 ${at(2 * r, 0)} A ${r} ${r} 0 1 1 ${at(0, 0)} Z`, filled: false, back: 2 * r }; }
    case 'crows-foot': return { d: `M ${at(0, s / 2)} L ${at(s, 0)} L ${at(0, -s / 2)} M ${at(0, 0)} L ${at(s, 0)}`, filled: false, back: 0 };
    default: return null;
  }
}

/** The background of the canvas as the surface draws it. */
export function backgroundOf(style: Style): { pattern: 'dots' | 'grid' | 'plain'; color?: string } {
  const x = exact(style.backgroundColor);
  if (x) return { pattern: (style.background as 'dots' | 'grid' | 'plain') ?? 'dots', color: x + '14' };
  const p = hue(style.backgroundColor);
  return { pattern: (style.background as 'dots' | 'grid' | 'plain') ?? 'dots', ...(p && { color: `hsl(${p.h} ${p.s}% 55% / .07)` }) };
}

/** The colour a hand-drawn fill is drawn in: hatching needs the colour itself, not the faint tint of a clean fill. */
export function sketchFillPaint(style: Style): string {
  if (style.fillColor === undefined || style.fillMode === 'outline') return 'none';
  if (style.fillStyle === 'solid') return fillPaint(style);
  const x = exact(style.fillColor); if (x) return x;
  const p = hue(style.fillColor);
  return p ? `hsl(${p.h} ${p.s}% 55%)` : 'var(--edge)';
}

/**
 * Where the text at one end of a line goes: just past the end's mark, beside the line and clear of it.
 * On a run that goes sideways it sits above the line, reading away from the shape; on one that goes up or down
 * it sits to the right. `y` is the text's baseline, for text `size` pixels high.
 */
export function endLabelSpot(end: Point, toward: Point, mark: number, size = 11): { x: number; y: number; anchor: 'start' | 'end' } {
  const dx = toward.x - end.x, dy = toward.y - end.y, gap = mark + 8, clear = 5;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? { x: end.x + gap, y: end.y - clear, anchor: 'start' } : { x: end.x - gap, y: end.y - clear, anchor: 'end' };
  // the cap height of the text is about 0.72 of its size: a baseline that far below the gap puts its top on the gap
  return { x: end.x + clear, y: dy >= 0 ? end.y + gap + size * 0.72 : end.y - gap, anchor: 'start' };
}
