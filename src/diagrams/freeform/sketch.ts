/**
 * The sketch look: any outline drawn by hand. Every shape is already an outline (SVG path data), so Rough.js
 * roughens that path whatever the shape is: a rectangle, a cylinder, a block arrow, a line, a line's end, or a
 * kind of shape added next year. Nothing here knows about any one shape.
 *
 * The wobble is seeded from the shape's id, so a shape looks the same on every redraw, on every computer and in
 * exports. Roughening is worked out once per outline and style, and remembered.
 */
import rough from 'roughjs/bin/rough';
import type { Style } from '../../core/style';

export interface Stroke { d: string; stroke: string; strokeWidth: number; fill: string }

const generator = rough.generator();
const remembered = new Map<string, Stroke[]>();

/** A whole number from a shape's id: the same id always wobbles the same way. */
export function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 2147483646 + 1;
}

/** How a hand-drawn fill is drawn: lines (hatching), crossed lines, dots, a zigzag, or flat. */
const FILLS: Record<string, string> = { hatch: 'hachure', 'cross-hatch': 'cross-hatch', dots: 'dots', zigzag: 'zigzag', solid: 'solid' };

/**
 * The hand-drawn strokes for one outline. `fill` is the colour hatching is drawn in ('none' for no fill),
 * `stroke` the colour of the outline. An outline of several pieces (a cylinder) is roughened piece by piece.
 */
export function sketch(d: string, seed: number, look: { stroke: string; strokeWidth: number; fill: string; fillStyle?: string; dash?: string }): Stroke[] {
  const key = [d, seed, look.stroke, look.strokeWidth, look.fill, look.fillStyle, look.dash].join('|');
  const known = remembered.get(key);
  if (known) return known;
  const options = {
    seed, roughness: 1.1, bowing: 1, stroke: look.stroke === 'none' ? 'transparent' : look.stroke, strokeWidth: look.strokeWidth,
    fill: look.fill === 'none' || look.fill === 'transparent' ? undefined : look.fill,
    fillStyle: FILLS[look.fillStyle ?? 'hatch'] ?? 'hachure', hachureGap: 5 + look.strokeWidth * 1.5, fillWeight: Math.max(0.7, look.strokeWidth * 0.6),
    ...(look.dash ? { strokeLineDash: look.dash.split(' ').map(Number) } : {}),
  };
  const out: Stroke[] = [];
  for (const piece of d.split(/(?=M )/)) {
    for (const p of generator.toPaths(generator.path(piece, options))) out.push({ d: p.d, stroke: p.stroke, strokeWidth: p.strokeWidth, fill: p.fill ?? 'none' });
    options.fill = undefined;                                   // only the first piece (the silhouette) is filled
  }
  if (remembered.size > 4000) remembered.clear();
  remembered.set(key, out);
  return out;
}

/** A line through `points`, by hand. */
export function sketchLine(points: { x: number; y: number }[], seed: number, look: { stroke: string; strokeWidth: number; dash?: string }): Stroke[] {
  const d = points.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
  return sketch(d, seed, { ...look, fill: 'none' });
}

export const isSketch = (style: Style) => style.look === 'sketch';
