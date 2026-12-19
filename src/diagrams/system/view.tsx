/**
 * The system as a view on the canvas screen: its drawing (Canvas.tsx) as the layer under the screen's own shapes,
 * and what a press on that drawing means.
 *
 *   - drag a component to move it (with the others selected), into or out of an environment
 *   - drag the dot on a component's side to another component to connect them
 *   - drag an environment to move it with everything inside it, into or out of another environment
 *   - drag the right edge of a selected card to widen it; double-click that edge to go back to the standard width
 *   - double-click a component to rename it; double-click empty canvas to add one there
 *   - a selection box (Shift-drag, or press and hold) takes components
 *
 * A press anywhere else (a frame, text, a sticky note, empty canvas) is the screen's, as on any canvas.
 */
import { openQuickAdd } from '../../palette/store';
import { ancestry, WIDTH_MIN, WIDTH_MAX, type Frame } from '../../domain/model';
import { editor, isSelected, makePrimary, select, selectOne, toggleSelected } from '../../store/editor';
import * as history from '../../store/history';
import type { Point } from '../../store/viewport';
import { hint, holdPanel, releasePanel } from '../../store/ui';
import { ofTheSystem } from '../../kinds/system/merge';
import type { Drag, Press } from '../../input/intents';
import { kindViews, type KindHit, type KindView } from '../freeform/kindView';
import { setPanelUi } from './panel/ui';
import { computeFrames, containerAt, nodeH, nodeW, opposite, pathBetween, port, routeSides, snap, type Side } from './geometry';
import { connect, toggleDetail } from './actions';
import { edit, findNode, selectedNodeIds, sysDoc } from './state';
import { setOverlay, setRenaming } from './gestureUi';
import { DEFS, SysEmpty, SysLayer, SysOverlay } from './Canvas';

const data = (t: Element, attr: string) => t.closest<SVGElement>(`[data-${attr}]`)?.getAttribute(`data-${attr}`) ?? null;
/** What is selected, as the panel knows it: kept quiet after a drag, so it does not pop up over what was moved. */
const selKey = () => { const s = editor().selection; return s ? s.type + ':' + s.ids[0] : ''; };
/** Where each of `ids` is now. */
const placesOf = (ids: string[]): Record<string, Point> => {
  const d = sysDoc();
  return Object.fromEntries(ids.flatMap(i => { const n = findNode(d, i); return n ? [[i, { x: n.x, y: n.y }]] : []; }));
};
/** Every component in `ids`, moved by dx, dy from where it started (environments' stored frames too). */
const shift = (start: Record<string, Point>, dx: number, dy: number, frames: Record<string, Frame> = {}) => edit(d => {
  for (const n of d.nodes) { const s = start[n.id]; if (s) { n.x = snap(s.x + dx); n.y = snap(s.y + dy); } }
  for (const cid in frames) { const f = frames[cid]; d.frames[cid] = { ...f, x: snap(f.x + dx), y: snap(f.y + dy) }; }
});

/** What a press on the system landed on. */
type What =
  | { act: 'grip'; id: string }
  | { act: 'port'; id: string; side: Side }
  | { act: 'toggle'; id: string }
  | { act: 'node'; id: string; endpoint: boolean }
  | { act: 'edge'; id: string }
  | { act: 'frame'; id: string };
type SysHit = KindHit & What;

// ---------- the drags ----------

/** The selected components moved; let go over an environment and they move into it (over none: out of theirs). */
function moveNodes(from: Press): Drag {
  const ids = selectedNodeIds(), start = placesOf(ids), origin = from.at;
  return {
    start() { holdPanel(); history.begin(); },
    move(p) {
      shift(start, p.at.x - origin.x, p.at.y - origin.y);
      // the frame under the pointer is where they will land (frames still fitted to where they started)
      const d = sysDoc(), over = containerAt(d, computeFrames(d, start), p.at.x, p.at.y);
      setOverlay({ dragging: { ids: new Set(ids), pinned: start }, targetFrame: over && !ids.some(id => (findNode(d, id)?.container ?? null) === over) ? over : null });
    },
    end(p) {
      const d = sysDoc(), into = containerAt(d, computeFrames(d, start), p.at.x, p.at.y);
      edit(dd => { for (const n of dd.nodes) if (start[n.id] && (n.container ?? null) !== into) n.container = into; });
      history.end(); setOverlay({}); releasePanel(false, selKey());
    },
    click() { releasePanel(true, selKey()); },
  };
}

/** An environment moved with everything inside it; let go over another and it moves into that one. */
function moveFrame(from: Press, id: string): Drag {
  const d = sysDoc(), fr = computeFrames(d), origin = from.at;
  const inside = (cid: string | null | undefined) => ancestry(d, cid).includes(id);
  const start = placesOf(d.nodes.filter(n => inside(n.container)).map(n => n.id));
  const frames = Object.fromEntries(d.containers.filter(c => inside(c.id)).map(c => [c.id, { ...(d.frames[c.id] ?? fr[c.id]) }]));
  const parent = d.containers.find(c => c.id === id)?.parent ?? null;
  let target: string | null = null;
  return {
    start() { holdPanel(); history.begin(); },
    move(p) {
      shift(start, p.at.x - origin.x, p.at.y - origin.y, frames);
      const now = sysDoc(), over = containerAt(now, computeFrames(now), p.at.x, p.at.y, id);
      target = over !== parent ? over : null;
      setOverlay({ targetFrame: target });
    },
    end() {
      edit(dd => {
        const c = dd.containers.find(x => x.id === id); if (!c) return;
        if (target !== null) { c.parent = target; return; }
        // let go over no other environment: it belongs to whichever its top edge now sits in
        const f = computeFrames(dd)[id], over = containerAt(dd, computeFrames(dd), f.x + f.w / 2, f.y + 8, id);
        if (over !== (c.parent ?? null)) c.parent = over;
      });
      history.end(); setOverlay({}); releasePanel(false, selKey());
    },
    click() { releasePanel(true, selKey()); },
  };
}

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

/** The right edge of a selected card: drag to widen it; a click there twice goes back to the standard width. */
let lastGrip = { id: '', t: 0 };
function resizeCard(from: Press, id: string): Drag {
  const d = sysDoc(), n = findNode(d, id), startW = n ? nodeW(d, n) : 0, origin = from.at;
  return {
    start() { history.begin(); },
    move(p) {
      const width = Math.min(WIDTH_MAX, Math.max(WIDTH_MIN, Math.round((startW + p.at.x - origin.x) / 8) * 8));
      edit(dd => { const x = dd.nodes.find(m => m.id === id); if (x) x.width = width; });
    },
    end() { history.end(); },
    click() {
      const now = performance.now();
      if (lastGrip.id === id && now - lastGrip.t < 400) {
        lastGrip = { id: '', t: 0 };
        edit(dd => { const x = dd.nodes.find(m => m.id === id); if (x) delete x.width; });
      } else lastGrip = { id, t: now };
    },
  };
}

/** A selection box: the components it touches. Shift adds them to those already selected. */
function boxNodes(from: Press, held: boolean): Drag {
  const s = editor().selection, base = !held && s?.type === 'node' ? s.ids : [], origin = from.at;
  return {
    start() {
      if (!held) return;
      // a press held on an environment had selected it, and held the panel back: let go of both
      releasePanel(true, '');
      select(null); setOverlay({ hold: origin });
    },
    move(p) {
      const x = Math.min(origin.x, p.at.x), y = Math.min(origin.y, p.at.y), w = Math.abs(p.at.x - origin.x), h = Math.abs(p.at.y - origin.y);
      const d = sysDoc();
      const hits = d.nodes.filter(n => n.x < x + w && n.x + nodeW(d, n) > x && n.y < y + h && n.y + nodeH(d, n) > y).map(n => n.id);
      const ids = [...new Set([...base, ...hits])];
      select(ids.length ? { type: 'node', ids } : null);
      setOverlay({ marquee: { x, y, w, h } });
    },
    end() { setOverlay({}); },
  };
}

export const systemView: KindView = {
  Layer: SysLayer,
  defs: DEFS,
  Empty: SysEmpty,
  Overlay: SysOverlay,
  draws: ofTheSystem,
  takesPictures: true,
  // only the dots that show (on a selected card) and its resize edge: a finger beside one is taken to mean it
  handles: '.node.sel [data-handle],[data-node] [data-resize]',

  hit({ target, shift }) {
    const own = (what: What, kind: 'handle' | 'item', more: Partial<KindHit> = {}): SysHit => ({ ...what, kind, own: true, ...more });
    const node = data(target, 'node');
    if (node) {
      if (target.closest('[data-resize]')) return own({ act: 'grip', id: node }, 'handle');
      const side = data(target, 'handle');
      if (side) return own({ act: 'port', id: node, side: side as Side }, 'handle');
      const toggle = data(target, 'toggle');
      if (toggle) return own({ act: 'toggle', id: toggle }, 'item');
      return own({ act: 'node', id: node, endpoint: !!target.closest('[data-endpoint]') }, 'item', { selected: isSelected(editor().selection, 'node', node) });
    }
    const edge = data(target, 'edge');
    if (edge) return own({ act: 'edge', id: edge }, 'item', { selected: isSelected(editor().selection, 'edge', edge) });
    const frame = data(target, 'container');
    // with Shift, a press on an environment starts a selection box, as on empty canvas
    if (frame && !shift) return own({ act: 'frame', id: frame }, 'item', { selected: isSelected(editor().selection, 'container', frame), holds: true });
    return null;
  },

  pick(p, hit) {
    const h = hit as SysHit;
    switch (h.act) {
      case 'toggle': toggleDetail(h.id); return false;
      case 'node':
        if (p.shift || p.mod) { toggleSelected('node', h.id); return false; }
        if (!isSelected(editor().selection, 'node', h.id)) selectOne('node', h.id); else makePrimary('node', h.id);
        // a click on an endpoint row of an expanded service opens its Endpoints tab
        if (h.endpoint) setPanelUi({ tab: 'schema' });
        holdPanel();
        return true;
      case 'edge': selectOne('edge', h.id); return true;
      case 'frame': selectOne('container', h.id); holdPanel(); return true;
      default: return false;
    }
  },

  drag(p, hit) {
    const h = hit as SysHit;
    switch (h.act) {
      case 'grip': return resizeCard(p, h.id);
      case 'port': return drawConnection(h.id, h.side);
      case 'node': return moveNodes(p);
      case 'frame': return moveFrame(p, h.id);
      default: return null;
    }
  },

  box: boxNodes,

  /** Double-click a component to rename it; double-click empty canvas to add a component there. */
  doubleTap({ screen }) {
    const t = document.elementFromPoint(screen.x, screen.y); if (!t) return false;
    const node = data(t, 'node');
    if (node) { if (!t.closest('[data-handle],[data-toggle],[data-resize]')) setRenaming(node); return true; }
    if (t.closest('.fhead, [data-edge], .edge-label, [data-shape], [data-note]')) return false;
    openQuickAdd(screen.x, screen.y);
    return true;
  },
};

kindViews.system = systemView;
