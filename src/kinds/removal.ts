/**
 * What removing shapes from a canvas takes, as edits: the same for the screen and for an assistant's tools.
 *
 * Removing a shape can mean more than deleting it. A connection (a call, a relation) cannot have a loose end,
 * so it goes with either of the shapes it joins. And a kind of canvas may say what else must change first (a
 * sequence's block loses its branches; a note over a lifeline that is going goes too).
 *
 * The edits are in the order they must be applied. One of them may be about a shape an earlier one already
 * removed (a line that went with its shape): whoever applies them skips those.
 */
import { remove, type Edit } from '../core/edits';
import { isLine, type Canvas, type Shape } from '../core/model';
import { catalogueFor, kindOf } from './index';

export function removalEdits(canvas: Canvas, chosen: string[], withContents = false): Edit[] {
  const going = new Set(chosen);
  const connections = connectionsJoining(canvas, going).filter(id => !going.has(id));
  const ids = [...connections, ...chosen];
  const first = kindOf(canvas).onDelete?.(canvas, ids) ?? [];
  return [...first, ...ids.map(id => remove(id, withContents))];
}

/** The connections with an end on one of the shapes that are going. A plain line is not one: it keeps a free end. */
function connectionsJoining(canvas: Canvas, going: Set<string>): string[] {
  const definitions = catalogueFor(canvas).definitions;
  const isConnection = (shape: Shape) => isLine(shape) && !!definitions[shape.definition]?.connection;
  const joinsOneGoing = (shape: Shape) => isLine(shape) && (endsOn(shape.start, going) || endsOn(shape.end, going));
  return canvas.shapes.filter(shape => isConnection(shape) && joinsOneGoing(shape)).map(shape => shape.id);
}

function endsOn(end: { shape: string } | undefined, going: Set<string>): boolean {
  return end !== undefined && going.has(end.shape);
}
