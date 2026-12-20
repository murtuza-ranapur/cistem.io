/**
 * The system as a view on the canvas screen: its drawing (Canvas.tsx) as the layer, and the system's own tools.
 *
 * A component, a connection and an environment are shapes like any other: the canvas screen selects them, moves
 * them (into and out of environments, as into and out of any frame), resizes them, takes them in a selection box
 * and deletes them. What is here is only what a system adds:
 *
 *   - click the arrow on a card to open or close its detail
 *   - double-click a component to rename it in its card; double-click empty canvas to add one there
 *   - double-click a card's resize handle to go back to the width of its type
 */
import { openQuickAdd } from '../../palette/store';
import { editor } from '../../store/editor';
import { ofTheSystem } from '../../kinds/system/merge';
import { kindViews, type KindHit, type KindView } from '../freeform/kindView';
import { toggleDetail } from './actions';
import { edit, partOf, sysDoc } from './state';
import { setRenaming } from './gestureUi';
import { DEFS, SysEmpty, SysLayer, SysOverlay } from './Canvas';

const data = (t: Element, attr: string) => t.closest<SVGElement>(`[data-${attr}]`)?.getAttribute(`data-${attr}`) ?? null;

/** The part of a card that is the system's own to press: the arrow that opens its detail. */
type SysHit = KindHit & { act: 'toggle'; id: string };

export const systemView: KindView = {
  Layer: SysLayer,
  defs: DEFS,
  Empty: SysEmpty,
  Overlay: SysOverlay,
  draws: ofTheSystem,
  takesPictures: true,

  hit({ target }) {
    const node = data(target, 'node');
    if (!node) return null;
    const toggle = data(target, 'toggle');
    if (toggle) return { act: 'toggle', id: toggle, kind: 'item', own: true } as SysHit;
    return null;                       // the card itself is the screen's, like any shape
  },

  pick(_p, hit) {
    toggleDetail((hit as SysHit).id);
    return false;
  },

  // a connection is drawn from the canvas screen's dots, like a line out of any shape
  drag: () => null,

  doubleTap({ screen }) {
    const t = document.elementFromPoint(screen.x, screen.y); if (!t) return false;
    // a card's resize handle: back to the width its type gives it
    const one = editor().selection?.type === 'shape' && editor().selection!.ids.length === 1 ? editor().selection!.ids[0] : null;
    if (t.closest('[data-resize]') && one && partOf(sysDoc(), one) === 'node') {
      edit(d => { const n = d.nodes.find(x => x.id === one); if (n) delete n.width; });
      return true;
    }
    const node = data(t, 'node');
    if (node) { if (!t.closest('[data-toggle]')) setRenaming(node); return true; }
    if (t.closest('[data-shape], [data-note], .ff-resize')) return false;
    openQuickAdd(screen.x, screen.y);
    return true;
  },
};

kindViews.system = systemView;
