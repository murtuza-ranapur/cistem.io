/** The system diagram: components with capacity, connections, environments and load. */
import { noteBoxes } from '../../notes/boxes';
import { adopt, makeNode } from '../../domain/model';
import { sysToFile, systemCanvas } from '../../domain/document';
import { sysOf } from '../../kinds/system/merge';
import { hasMod } from '../../lib/browser';
import type { DiagramModule } from '../types';
import { requestRename } from './Canvas';
import { freeform } from '../freeform';
import './view';
import { usePalette, RAIL_ORDER } from './Rail';
import { Panel as SystemPanel } from './panel/Panel';
import { Panel as ShapePanel } from '../freeform/Panel';
import { createElement } from 'react';
import { SystemTools, LoadButton, loadLens } from './HeaderItems';
import { loadOn, toggleLoadView } from '../../store/loadView';
import { addContainer, addNode, duplicateSelection, organise, toggleAllDetail, toggleDetail } from './actions';
import { copy, paste } from './clipboard';
import { madeFrom } from './madeFrom';
import { bounds } from '../../store/viewport';
import { diagramBounds } from './geometry';
import { partOf, primaryPart, resultsOf, selectedNodeIds, sysDoc } from './state';
import { fmtMs } from '../../lib/format';
import { useEditor } from '../../store/editor';
import type { SystemCanvas } from '../../kinds/system/convert';

const VERDICT = { ok: 'Handles it', warn: 'Near limit', crit: 'Breaks' } as const;
const ms = (v: number) => v >= 1e4 ? fmtMs(v) : v.toFixed(0) + ' ms';

const shapes = freeform as unknown as DiagramModule<'system'>;
/** The one selected shape, when it is a component. */
const oneComponent = () => { const p = primaryPart(sysDoc()); return p?.part === 'node' ? p.id : null; };

/** The keys a system adds. Everything else (arrows to nudge, ⌘G, Escape) is the canvas screen's, for any shape. */
function keydown(ev: KeyboardEvent): boolean {
  const mod = hasMod(ev), key = ev.key.toLowerCase();
  if (!mod && !ev.altKey) {
    if (key === 'o') { organise(); return true; }
    if (key === 'l') { toggleLoadView(); return true; }
    if (key === 'e') { addContainer(); return true; }
    const component = oneComponent();
    if (ev.key === ' ') { if (ev.shiftKey) toggleAllDetail(); else if (component) toggleDetail(component); return true; }
    // a component is renamed in its card
    if (ev.key === 'Enter' && component) { requestRename(component); return true; }
    // quick-add: 1–9 in rail order
    if (/^[1-9]$/.test(ev.key)) { const k = RAIL_ORDER()[+ev.key - 1]; if (k) addNode(k); return true; }
  }
  return !!shapes.keydown?.(ev);
}

/**
 * The system screen is the canvas screen (src/diagrams/freeform) on a canvas of the system kind. A component, a
 * connection and an environment are shapes: the screen selects, moves, resizes and deletes them as it does any
 * shape. What is here is what a system adds: its palette, panels, load, keys, organise, and its own copy and paste
 * (which take the connections between the components copied).
 */
export const system: DiagramModule<'system'> = {
  ...shapes,
  kind: 'system', label: 'system', untitled: 'Untitled system',
  blank: () => systemCanvas(adopt({ nodes: [makeNode('entry', 80, 200)], edges: [], containers: [], links: [], frames: {}, detail: {} })),
  toFile: (canvas, meta) => sysToFile(canvas, meta),

  usePalette, quickAdd: true,
  // a component, connection or environment is edited in the system's panel; a plain shape (a frame, text) in the canvas screen's
  Panel: () => createElement(useEditor(e => e.selection?.type === 'shape' && !primaryPart(sysOf(e.open.doc as SystemCanvas), e.selection)) ? ShapePanel : SystemPanel),
  barTools: ['service', 'db', 'queue', 'cache'],
  HeaderInfo: LoadButton,
  Tools: SystemTools,
  lens: loadLens,
  panelFor: sel => sel?.type === 'shape',
  verdict(canvas) {
    if (!loadOn()) return null;
    const doc = sysOf(canvas);
    const v = resultsOf(doc).verdict;
    return {
      status: v.status,
      text: (v.node && resultsOf(doc).nodes[v.node.id]?.lag ? 'Falls behind' : VERDICT[v.status]) + (v.node ? ` at ${v.node.name}` : ''),
      detail: `~${ms(v.lat)}` + (v.converged ? '' : ' · not converging'),
      // the time after a publish isn't part of the request: kept out of the badge, in its tooltip
      title: `Request: ~${ms(v.lat)} end to end` + (v.asyncLat > 0 ? `\nAfter a publish: ~${ms(v.asyncLat)} through the consumers${Object.values(resultsOf(doc).nodes).some(r => r.lag) ? ', plus the lag of any falling behind' : ''}` : ''),
    };
  },

  bounds: canvas => {
    const own = bounds([...diagramBounds(sysOf(canvas)), ...noteBoxes(canvas.notes)]), f = shapes.bounds(canvas);
    if (!f || !own) return own ?? f;
    const x = Math.min(own.x, f.x), y = Math.min(own.y, f.y);
    return { x, y, w: Math.max(own.x + own.w, f.x + f.w) - x, h: Math.max(own.y + own.h, f.y + f.h) - y };
  },
  selectionBox(canvas, sel) {
    const box = shapes.selectionBox?.(canvas, sel) ?? null;
    // an environment can be very big: what is brought into view is its title bar
    return box && sel.type === 'shape' && partOf(sysOf(canvas), sel.ids[0]) === 'container' ? { ...box, w: Math.min(box.w, 360), h: Math.min(box.h, 60) } : box;
  },

  keydown,
  // ⌘D and copy take the connections between the components chosen, which the canvas screen's do not yet
  duplicate: () => (selectedNodeIds().length ? duplicateSelection() : shapes.duplicate?.()),
  organise,
  madeFrom,
  copy: () => (primaryPart(sysDoc()) ? copy() : shapes.copy?.() ?? null),
  paste: (text, at, repeat) => paste(text, at, repeat) || shapes.paste(text, at, repeat),
};
