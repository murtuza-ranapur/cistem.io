/**
 * The system as a view on the canvas screen: its drawing (Canvas.tsx) as the layer, and the system's own tools.
 *
 * A component, a connection and an environment are shapes like any other: the canvas screen selects them, moves
 * them (into and out of environments, as into and out of any frame), resizes them, takes them in a selection box
 * and deletes them. What is here is only what a system adds:
 *
 *   - click the arrow on a card to open or close its detail
 *   - double-click empty canvas to add a component there
 *   - double-click a card's resize handle to go back to the width of its type
 */
import { openQuickAdd } from '../../palette/store';
import { editor } from '../../store/editor';
import { ofTheSystem } from '../../kinds/system/merge';
import { kindViews, type KindHit, type KindView } from '../freeform/kindView';
import { toggleDetail } from './actions';
import { partOf, sysDoc } from './state';
import { apply } from '../freeform/actions';
import { findShape } from '../freeform/model';
import type { FreeDoc } from '../../domain/freeform';
import { resize } from '../../core/edits';
import type { Shape } from '../../core/model';
import { TYPES } from '../../domain/model';
import { DRAWER } from '../../kinds/system/drawer';
import { loadOn, useLoadView } from '../../store/loadView';
import { DEFS, SysEmpty, SysLayer, SysTop } from './Canvas';

const data = (t: Element, attr: string) => t.closest<SVGElement>(`[data-${attr}]`)?.getAttribute(`data-${attr}`) ?? null;

/** The part of a card that is the system's own to press: the arrow that opens its detail. */
type SysHit = KindHit & { act: 'toggle'; id: string };

/** While load is shown, a drawer hangs below every card. */
const drawer = (s: Shape) => (s.definition in TYPES ? DRAWER.h : 0);

export const systemView: KindView = {
  Layer: SysLayer,
  Top: SysTop,
  // a connection runs under the cards, as it always has
  under: s => s.definition === 'call',
  // the selected card is drawn over the others, so an opened one is not covered by its neighbours
  onTop: selected => (selected && partOf(sysDoc(), selected) === 'node' ? selected : null),
  hangs: { now: () => (loadOn() ? drawer : undefined), subscribe: changed => useLoadView.subscribe(changed) },
  defs: DEFS,
  Empty: SysEmpty,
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
      // a width of nothing is the width its type gives it
      const shape = findShape(editor().open.doc as FreeDoc, one);
      if (shape) apply(resize(one, 0, shape.size.height));
      return true;
    }
    // the arrow that opens a card is pressed, not renamed; anywhere else on a shape is the screen's (its text box)
    if (t.closest('[data-toggle]')) return true;
    if (t.closest('[data-shape], [data-note], .ff-resize')) return false;
    openQuickAdd(screen.x, screen.y);
    return true;
  },
};

kindViews.system = systemView;
