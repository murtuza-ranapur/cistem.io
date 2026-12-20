/**
 * The system as a view on the canvas screen: its drawing (Canvas.tsx) as the layer, and the system's own tools.
 *
 * A component, a connection and an environment are shapes like any other: the canvas screen selects them, moves
 * them (into and out of environments, as into and out of any frame), resizes them, takes them in a selection box
 * and deletes them. What is here is only what a system adds:
 *
 *   - drag the dot on a component's side to another component to connect them
 *   - click the arrow on a card to open or close its detail
 *   - double-click a component to rename it in its card; double-click empty canvas to add one there
 *   - double-click a card's resize handle to go back to the width of its type
 */
import { openQuickAdd } from '../../palette/store';
import { editor } from '../../store/editor';
import type { Point } from '../../store/viewport';
import { hint } from '../../store/ui';
import { ofTheSystem } from '../../kinds/system/merge';
import type { Drag } from '../../input/intents';
import { kindViews, type KindHit, type KindView } from '../freeform/kindView';
import { opposite, pathBetween, port, routeSides, type Side } from './geometry';
import { connect, toggleDetail } from './actions';
import { edit, findNode, partOf, sysDoc } from './state';
import { setOverlay, setRenaming } from './gestureUi';
import { DEFS, SysEmpty, SysLayer, SysOverlay } from './Canvas';

const data = (t: Element, attr: string) => t.closest<SVGElement>(`[data-${attr}]`)?.getAttribute(`data-${attr}`) ?? null;

/** The parts of a card that are the system's own to press: a dot on its side, the arrow that opens its detail. */
type Zone = { act: 'port'; id: string; side: Side } | { act: 'toggle'; id: string };
type SysHit = KindHit & Zone;

/** From the dot on a component's side: a connection to the component it is let go on. */
function drawConnection(id: string, side: Side): Drag {
  let target: string | null = null;
  return {
    start() { hint('Drop on a component to connect'); },
    move(p) {
      const d = sysDoc(), a = findNode(d, id); if (!a) return;
      const over = document.elementFromPoint(p.screen.x, p.screen.y), on = over && data(over, 'node');
      target = on && on !== id ? on : null;
      const b = findNode(d, target);
      let q: Point = p.at, s2 = opposite(side);
      if (b) { s2 = routeSides(d, a, b)[1]; q = port(d, b, s2); }
      setOverlay({ connect: { d: pathBetween(port(d, a, side), q, side, s2), target } });
    },
    end() {
      hint(null); setOverlay({});
      if (target && findNode(sysDoc(), id) && findNode(sysDoc(), target)) connect(id, target);
    },
  };
}

export const systemView: KindView = {
  Layer: SysLayer,
  defs: DEFS,
  Empty: SysEmpty,
  Overlay: SysOverlay,
  draws: ofTheSystem,
  takesPictures: true,
  // the dots that show (on a selected card): a finger beside one is taken to mean it
  handles: '.node.sel [data-handle]',

  hit({ target }) {
    const node = data(target, 'node');
    if (!node) return null;
    const side = data(target, 'handle');
    if (side) return { act: 'port', id: node, side: side as Side, kind: 'handle', own: true } as SysHit;
    const toggle = data(target, 'toggle');
    if (toggle) return { act: 'toggle', id: toggle, kind: 'item', own: true } as SysHit;
    return null;                       // the card itself is the screen's, like any shape
  },

  pick(_p, hit) {
    const h = hit as SysHit;
    if (h.act === 'toggle') toggleDetail(h.id);
    return false;
  },

  drag(_p, hit) {
    const h = hit as SysHit;
    return h.act === 'port' ? drawConnection(h.id, h.side) : null;
  },

  doubleTap({ screen }) {
    const t = document.elementFromPoint(screen.x, screen.y); if (!t) return false;
    // a card's resize handle: back to the width its type gives it
    const one = editor().selection?.type === 'shape' && editor().selection!.ids.length === 1 ? editor().selection!.ids[0] : null;
    if (t.closest('[data-resize]') && one && partOf(sysDoc(), one) === 'node') {
      edit(d => { const n = d.nodes.find(x => x.id === one); if (n) delete n.width; });
      return true;
    }
    const node = data(t, 'node');
    if (node) { if (!t.closest('[data-handle],[data-toggle]')) setRenaming(node); return true; }
    if (t.closest('[data-shape], [data-note], .ff-resize')) return false;
    openQuickAdd(screen.x, screen.y);
    return true;
  },
};

kindViews.system = systemView;
