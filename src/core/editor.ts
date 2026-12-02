/**
 * The Editor: a canvas being worked on, and its history.
 *
 * Nothing edits a shape directly. `change` applies one Edit to a copy of the current canvas, checks every
 * rule, and only then makes the copy the current canvas. Undo and redo switch between whole canvas versions;
 * versions share whatever did not change, so keeping them is cheap. History is never saved with the diagram.
 *
 * An Editor is a value: each function returns the next one and leaves the one it was given alone.
 */
import { produce } from 'immer';
import type { Canvas } from './model';
import type { Catalogue } from './properties';
import { applyEdit, Refused, type Edit } from './edits';
import { brokenRules } from './rules';

export interface Editor {
  current: Canvas;
  /** Earlier versions, oldest first. */
  past: Canvas[];
  /** Versions undone and not yet redone, next-to-redo last. */
  future: Canvas[];
}

export const openEditor = (canvas: Canvas): Editor => ({ current: canvas, past: [], future: [] });

/**
 * Apply one edit. Throws Refused, and changes nothing, when the edit can't be applied or breaks a rule.
 * An edit that leaves the canvas as it was (bringing the front shape to the front) is not a step in the history.
 */
export function change(editor: Editor, edit: Edit, catalogue: Catalogue): Editor {
  const next = produce(editor.current, draft => applyEdit(draft, edit));
  if (next === editor.current) return editor;                // nothing changed, so there is nothing to undo
  // An edit may not make things worse. A canvas can arrive already broken (a file that uses a kind of shape this
  // app does not have); that must not stop the user moving or deleting everything else on it.
  const already = new Set(brokenRules(editor.current, catalogue));
  const broken = brokenRules(next, catalogue).filter(problem => !already.has(problem));
  if (broken.length) throw new Refused(broken[0]);
  return { current: next, past: [...editor.past, editor.current], future: [] };
}

/**
 * Apply several edits as ONE step: a drag that moves a shape and takes it out of its container is undone
 * in one go. If any of them is refused, none is applied.
 */
export function changeAll(editor: Editor, edits: Edit[], catalogue: Catalogue): Editor {
  let next = editor;
  for (const edit of edits) next = change(next, edit, catalogue);
  return next.current === editor.current ? editor : { current: next.current, past: [...editor.past, editor.current], future: [] };
}

export function undo(editor: Editor): Editor {
  const previous = editor.past.at(-1);
  if (!previous) return editor;
  return { current: previous, past: editor.past.slice(0, -1), future: [...editor.future, editor.current] };
}

export function redo(editor: Editor): Editor {
  const next = editor.future.at(-1);
  if (!next) return editor;
  return { current: next, past: [...editor.past, editor.current], future: editor.future.slice(0, -1) };
}
