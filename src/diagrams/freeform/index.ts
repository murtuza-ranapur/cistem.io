/**
 * Free-form: plain shapes you place, label and move. The first kind of diagram built on the core model
 * (src/core), where every change is an edit checked against one set of rules.
 */
import { useBar } from './bar';
import { blankFree, type FreeDoc } from '../../domain/freeform';
import { isLine } from '../../core/model';
import { freeToFile } from '../../domain/document';
import { primary } from '../../store/editor';
import { hasMod } from '../../lib/browser';
import type { DiagramModule } from '../types';
import { copy, duplicate, groupSelected, nudge, paste, pickedFromGroup, remove, selectAll, selectGroupOf, startLabel, ungroupSelected } from './actions';
import { boxOfShape, freeBounds } from './model';
import { Canvas } from './Canvas';
import { Panel } from './Panel';
import { usePalette } from './Rail';

function keydown(ev: KeyboardEvent): boolean {
  const id = primary('shape');
  if (ev.key === 'Enter' && id) { startLabel(id); return true; }
  // ⌘G groups, ⇧⌘G ungroups
  if (hasMod(ev) && ev.key.toLowerCase() === 'g') return ev.shiftKey ? ungroupSelected() : groupSelected();
  // Escape from a member picked out of a group goes back to the group
  if (ev.key === 'Escape' && id && pickedFromGroup()) { selectGroupOf(id); return true; }
  if (hasMod(ev) || ev.altKey) return false;
  const step = ev.shiftKey ? 32 : 8;
  const dirs: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  return !!dirs[ev.key] && nudge(...dirs[ev.key]);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const freeform: DiagramModule<'freeform'> = {
  kind: 'freeform',
  label: 'free-form',
  untitled: 'Untitled free-form',
  blank: blankFree,
  toFile: (doc, meta) => freeToFile(doc, meta),
  Canvas, usePalette, Panel,
  barTools: ['line', 'text', 'sticky'], useBar,
  panelFor: sel => !!sel,
  verdict: (d: FreeDoc) => {
    const lines = d.shapes.filter(isLine).length, shapes = d.shapes.length - lines;
    return { status: 'none', text: plural(shapes, 'shape', 'shapes') + (lines ? ' · ' + plural(lines, 'line', 'lines') : '') };
  },
  bounds: freeBounds,
  selectionBox: (d, sel) => (sel.type === 'shape' ? boxOfShape(d, sel.ids[0]) : null),
  selectionAt(target) {
    const id = target.closest<SVGElement>('[data-shape]')?.dataset.shape;
    return id ? { type: 'shape', ids: [id] } : null;
  },
  keydown, remove, selectAll, duplicate, copy, paste,
};
