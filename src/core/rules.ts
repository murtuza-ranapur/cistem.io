/**
 * The rules a canvas must always satisfy. Every edit is checked against all of them in one place
 * (Editor.change), so a person, Claude and the server get the same answer.
 *
 * Each rule returns a sentence a person can read; an empty list means the canvas is valid.
 */
import { shapeById, type Canvas, type Definitions, type Shape } from './model';

export function brokenRules(canvas: Canvas, definitions: Definitions): string[] {
  const broken: string[] = [], seen = new Set<string>();
  for (const s of canvas.shapes) {
    if (seen.has(s.id)) broken.push(`there is already a shape called "${s.id}"`);
    seen.add(s.id);
    if (!definitions[s.definition]) broken.push(`"${s.definition}" is not a kind of shape`);
    if (s.size.width < 0 || s.size.height < 0) broken.push(`"${s.id}" cannot have a negative size`);
    if (s.parent !== undefined) broken.push(...containerRules(canvas, definitions, s, s.parent));
    // The list is the drawing order, so a shape listed before its container would be hidden behind it.
    if (s.parent !== undefined && seen.has(s.parent) === false && shapeById(canvas, s.parent)) broken.push(`"${s.id}" must be drawn in front of "${s.parent}", which it is inside`);
  }
  return broken;
}

/** A shape may only be inside a shape that exists and can contain, and never inside itself, however far down. */
function containerRules(canvas: Canvas, definitions: Definitions, shape: Shape, parentId: string): string[] {
  if (parentId === shape.id) return [`"${shape.id}" cannot be inside itself`];
  const parent = shapeById(canvas, parentId);
  if (!parent) return [`there is no shape called "${parentId}" to put "${shape.id}" inside`];
  if (!definitions[parent.definition]?.canContain) return [`"${parent.id}" cannot contain other shapes`];
  // walk outwards from the container; arriving back at the shape means it would contain itself
  const seen = new Set<string>();
  for (let at: Shape | undefined = parent; at; at = at.parent === undefined ? undefined : shapeById(canvas, at.parent)) {
    if (at.id === shape.id) return [`"${shape.id}" cannot be inside "${parentId}", which is inside it`];
    if (seen.has(at.id)) break;          // a loop further out: reported for the shapes that are in it
    seen.add(at.id);
  }
  return [];
}
