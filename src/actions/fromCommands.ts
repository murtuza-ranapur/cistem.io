/**
 * Actions from commands: one for each command that applies to the selected shapes as they are. Group needs two
 * or more that aren't one group already; ungroup needs a group; order and delete need anything at all.
 */
import { group, remove, reorder, ungroup, type Edit, type Layer } from '../core/edits';
import { isLine, type Canvas, type Shape } from '../core/model';
import type { Action } from './action';

const newGroupId = () => 'g' + Math.random().toString(36).slice(2, 9);

export function fromCommands(canvas: Canvas, shapes: Shape[]): Action[] {
  const ids = new Set(shapes.map(s => s.id));
  // in drawing order, so several shapes sent to the front keep their own order
  const inOrder = canvas.shapes.filter(s => ids.has(s.id));
  const groups = [...new Set(shapes.map(s => s.groupId).filter((g): g is string => g !== undefined))];
  const oneGroup = groups.length === 1 && shapes.every(s => s.groupId === groups[0]) && canvas.shapes.filter(s => s.groupId === groups[0]).length === shapes.length;
  const run = (id: string, label: string, grouped: string, edits: () => Edit[], danger = false): Action => ({ id, label, group: grouped, choices: [], edits, danger });
  const order = (to: Layer) => () => (to === 'back' ? [...inOrder].reverse() : inOrder).map(s => reorder(s.id, to));

  return [
    ...(shapes.length > 1 && !oneGroup ? [run('group', 'Group', 'arrange', () => [group(inOrder.map(s => s.id), newGroupId())])] : []),
    ...(groups.length ? [run('ungroup', 'Ungroup', 'arrange', () => groups.map(ungroup))] : []),
    run('front', 'Bring to front', 'arrange', order('front')),
    run('back', 'Send to back', 'arrange', order('back')),
    // lines first: a line goes with the shape it is attached to, and can't be deleted twice
    run('delete', 'Delete', 'delete', () => [...inOrder.filter(isLine), ...inOrder.filter(s => !isLine(s))].map(s => remove(s.id)), true),
  ];
}
