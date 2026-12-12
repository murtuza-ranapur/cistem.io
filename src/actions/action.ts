/**
 * An action: one thing that can be done to what is selected, and the edits that do it.
 *
 * Actions are worked out, not written by hand. A selection gets one for each style field its shapes take
 * (fromStyle.ts) and one for each command that applies to it (fromCommands.ts). So a new style field or a new
 * command shows up wherever actions are shown (a toolbar, a phone's bottom bar, Claude's tools) with no more code.
 *
 * An action only ever produces edits. Things that change the screen and not the canvas (open the palette, start
 * typing a label) are not actions.
 */
import type { Edit } from '../core/edits';
import type { Canvas, Shape } from '../core/model';
import type { Catalogue } from '../core/properties';
import type { StyleField } from '../core/style';
import { fromCommands } from './fromCommands';
import { fromStyle } from './fromStyle';

export interface Action {
  id: string;
  label: string;
  /** Actions shown together: "fill", "text", "order". */
  group: string;
  /** The style field it sets, when it sets one. */
  field?: StyleField;
  /** What can be chosen. Empty: there is nothing to choose, it just runs. */
  choices: readonly unknown[];
  /** What the selection has now, for an action with choices. */
  current?: unknown;
  /** It destroys something. */
  danger?: boolean;
  /** The edits that do it, for the choice made. */
  edits(choice?: unknown): Edit[];
}

/** Everything that can be done to the selected shapes. Nothing selected: nothing. */
export function actionsFor(canvas: Canvas, selected: string[], catalogue: Catalogue): Action[] {
  const shapes = selected.map(id => canvas.shapes.find(s => s.id === id)).filter((s): s is Shape => !!s);
  return shapes.length ? [...fromStyle(canvas, shapes, catalogue), ...fromCommands(canvas, shapes)] : [];
}
