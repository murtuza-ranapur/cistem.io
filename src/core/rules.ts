/**
 * The rules a canvas must always satisfy. Every edit is checked against all of them in one place
 * (Editor.change), so a person, Claude and the server get the same answer.
 *
 * Each rule returns a sentence a person can read; an empty list means the canvas is valid.
 */
import type { Canvas, Definitions } from './model';

export function brokenRules(canvas: Canvas, definitions: Definitions): string[] {
  const broken: string[] = [], seen = new Set<string>();
  for (const s of canvas.shapes) {
    if (seen.has(s.id)) broken.push(`there is already a shape called "${s.id}"`);
    seen.add(s.id);
    if (!definitions[s.definition]) broken.push(`"${s.definition}" is not a kind of shape`);
    if (s.size.width < 0 || s.size.height < 0) broken.push(`"${s.id}" cannot have a negative size`);
  }
  return broken;
}
