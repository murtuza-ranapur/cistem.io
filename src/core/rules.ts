/**
 * The rules a canvas must always satisfy. Every edit is checked against all of them in one place
 * (Editor.change), so a person, Claude and the server get the same answer.
 *
 * Each rule returns a sentence a person can read; an empty list means the canvas is valid.
 */
import { isDraft } from 'immer';
import { isLine, shapeById, type Canvas, type ConnectorShape, type Definitions, type Shape } from './model';
import { brokenProperties, type Catalogue } from './properties';
import { brokenReferences } from './project';
import { brokenStyle, canvasStyleFields, styleFields } from './style';

/**
 * Every edit checks the canvas before and after it, and the "after" of one edit is the "before" of the next, so
 * the answer for a version of a canvas is remembered (versions never change; a draft being edited is not kept).
 */
const checked = new WeakMap<Canvas, { catalogue: Catalogue; broken: string[] }>();

export function brokenRules(canvas: Canvas, catalogue: Catalogue): string[] {
  const known = checked.get(canvas);
  if (known?.catalogue === catalogue) return known.broken;
  const broken = [...check(canvas, catalogue), ...(catalogue.rules ?? []).flatMap(rule => rule(canvas, catalogue))];
  if (!isDraft(canvas)) checked.set(canvas, { catalogue, broken });
  return broken;
}

function check(canvas: Canvas, catalogue: Catalogue): string[] {
  const { definitions, capabilities, styles } = catalogue;
  const broken: string[] = [], seen = new Set<string>();
  if (styles) broken.push(...brokenStyle(canvas.style, canvasStyleFields(styles), 'the canvas', styles));
  for (const s of canvas.shapes) {
    if (seen.has(s.id)) broken.push(`there is already a shape called "${s.id}"`);
    seen.add(s.id);
    const definition = definitions[s.definition];
    if (!definition) broken.push(`"${s.definition}" is not a kind of shape`);
    else {
      broken.push(...brokenProperties(s, definition, capabilities));
      if (styles) broken.push(...brokenStyle(s.style, styleFields(definition, styles), `"${s.id}"`, styles));
      if (s.logo !== undefined && !definition.canHaveLogo) broken.push(`${/^[aeiou]/i.test(definition.name) ? 'an' : 'a'} ${definition.name.toLowerCase()} cannot have a logo`);
    }
    if (s.size.width < 0 || s.size.height < 0) broken.push(`"${s.id}" cannot have a negative size`);
    if (s.parent !== undefined) broken.push(...containerRules(canvas, definitions, s, s.parent));
    // The list is the drawing order, so a shape listed before its container would be hidden behind it.
    if (s.parent !== undefined && seen.has(s.parent) === false && shapeById(canvas, s.parent)) broken.push(`"${s.id}" must be drawn in front of "${s.parent}", which it is inside`);
    if (isLine(s)) broken.push(...lineRules(canvas, definitions, s));
  }
  broken.push(...brokenReferences(canvas, catalogue));
  return broken;
}

/** Each end of a line is attached or free, never both and never neither; and it attaches only to a shape that allows it. */
function lineRules(canvas: Canvas, definitions: Definitions, line: ConnectorShape): string[] {
  const broken: string[] = [];
  for (const which of ['start', 'end'] as const) {
    const connection = line[which], location = line[`${which}Location`];
    if (connection && location) { broken.push(`the ${which} of "${line.id}" cannot be both attached and free`); continue; }
    if (!connection && !location) { broken.push(`the ${which} of "${line.id}" must be attached to a shape or have a place`); continue; }
    if (!connection) continue;
    if (connection.shape === line.id) { broken.push(`"${line.id}" cannot be attached to itself`); continue; }
    const to = shapeById(canvas, connection.shape);
    if (!to) broken.push(`there is no shape called "${connection.shape}" to attach "${line.id}" to`);
    else if (!definitions[to.definition]?.connectable) broken.push(`"${to.id}" cannot be connected to`);
    else if (connection.position !== undefined && !(connection.position >= 0 && connection.position <= 1)) broken.push('a line attaches between 0 and 1 along a side');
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
