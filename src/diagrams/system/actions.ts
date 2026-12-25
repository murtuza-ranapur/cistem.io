/** Edits to the system diagram used by the canvas, the panel, the keys and the menus. */
import {
  NODE_H, CARD_ROOM, CONTAINER_KINDS, makeNode, makeContainer, typeDef, detailOf, hasSchemaDetail, topicFields, nodeWidth,
  type Doc, type Kind, type ContainerKind, type Node,
} from '../../domain/model';
import { layeredLayout } from '../../kinds/system/layout';
import { create } from 'zustand';
import { animate } from '../../lib/browser';
import { selectOne } from '../../store/editor';
import * as history from '../../store/history';
import { centre } from '../../store/viewport';
import { fitView } from '../../store/commands';
import { hint } from '../../store/ui';
import { computeFrames, containerAt, nodeBox, nodeH, nodeW, snap } from './geometry';
import { canvas, freshId, sysDoc } from './state';
import { apply } from '../freeform/actions';
import { clearProperty, insert, move, resize, setProperty, type Edit } from '../../core/edits';
import { componentShape, environmentShape } from '../../kinds/system/convert';

// ---------- adding ----------

/** Add a component at (x, y), or at the nearest free spot around the middle of the view. */
export function addNode(kind: Kind, x?: number, y?: number): Node {
  const doc = sysDoc(), w = typeDef(kind).w, tall = NODE_H + CARD_ROOM;
  if (x === undefined || y === undefined) {
    const c = centre();
    const start = { x: c.x - w / 2, y: c.y - NODE_H / 2 };
    const free = (px: number, py: number) => doc.nodes.every(o => px + w + 16 <= o.x || o.x + nodeW(doc, o) + 16 <= px || py + tall + 16 <= o.y || o.y + nodeH(doc, o) + CARD_ROOM + 16 <= py);
    // the centre may be taken: spiral outwards to the nearest spot that overlaps nothing
    ({ x, y } = start);
    outer: for (let ring = 0; ring < 12; ring++) for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
      const px = start.x + dx * (w + 24), py = start.y + dy * (tall + 24);
      if (free(px, py)) { x = px; y = py; break outer; }
    }
  }
  const made = makeNode(kind, snap(x!), snap(y!));
  const n = { ...made, id: freshId(doc, 'n', made.id) };
  n.container = containerAt(doc, computeFrames(doc), n.x + nodeWidth(n) / 2, n.y + NODE_H / 2);
  // a component is a shape: its type's fields are the shape's properties
  apply(insert([componentShape(n)]));
  selectOne('shape', n.id);
  return n;
}

/** Add an environment at (x, y) (its top-left), or in the middle of the view. */
export function addContainer(kind: ContainerKind = 'cloud', x?: number, y?: number) {
  const doc = sysDoc();
  if (x === undefined || y === undefined) { const c = centre(); x = c.x - 130; y = c.y - 70; }
  const made = makeContainer(kind, kind === 'cloud' ? 'New environment' : CONTAINER_KINDS[kind].label);
  const c = { ...made, id: freshId(doc, 'c', made.id) };
  c.parent = containerAt(doc, computeFrames(doc), x + 130, y + 70);
  const frame = { x: snap(x), y: snap(y), w: 260, h: 140 };
  // in front of the environments beside it and behind everything else: just after the last of them in the list
  // (else just after the environment it is in, else first of all)
  const shapes = canvas().shapes, siblings = doc.containers.filter(k => (k.parent ?? null) === (c.parent ?? null)).map(k => k.id);
  const last = Math.max(...siblings.map(id => shapes.findIndex(s => s.id === id)), c.parent ? shapes.findIndex(s => s.id === c.parent) : -1);
  apply(insert([environmentShape(c, frame, c.parent ?? undefined)], undefined, shapes[last + 1]?.id));
  selectOne('shape', c.id);
  return c;
}

// ---------- detail (expanded schemas) and making room ----------

const ROOM_GAP = 40;
interface Push { id: string; dx: number; dy: number; x: number; y: number }
/** Where neighbours were pushed from, per grown node, so collapsing can put them back. */
const pushes = new Map<string, Push[]>();

/**
 * Opening and closing cards, worked out on the system as it is read and said to the core as edits: a card's
 * detail is a property of its shape, and a neighbour that makes room is a shape that moves.
 */
class Detailing {
  private at = new Map<string, { x: number; y: number }>();
  private open: Doc['detail'];
  readonly edits: Edit[] = [];
  constructor(private doc: Doc) { this.open = { ...doc.detail }; }
  /** The system as it stands after the edits so far. */
  private now(): Doc { return { ...this.doc, detail: this.open, nodes: this.doc.nodes.map(n => { const p = this.at.get(n.id); return p ? { ...n, ...p } : n; }) }; }
  private shift(o: Node, dx: number, dy: number) { this.at.set(o.id, { x: o.x + dx, y: o.y + dy }); this.edits.push(move(o.id, dx, dy, true)); }

  expand(id: string) {
    const before = this.now(), was = before.nodes.find(x => x.id === id); if (!was || this.open[id] === 'expanded') return;
    const { w: w0, h: h0 } = nodeBox(before, was);
    this.open = { ...this.open, [id]: 'expanded' };
    this.edits.push(setProperty(id, 'detail', 'expanded'));
    // it grew from (w0, h0): push the cards below and to its right just enough to clear it
    const d = this.now(), n = d.nodes.find(x => x.id === id)!, { w, h } = nodeBox(d, n);
    const moved: Push[] = [], others = d.nodes.filter(o => o.id !== id);
    if (h > h0) {
      // the column below it: overlapping horizontally (with the new width) and starting below its old bottom
      const below = others.filter(o => o.x < n.x + w + 8 && o.x + nodeW(d, o) > n.x - 8 && o.y >= n.y + h0 - 8);
      const dy = below.length ? Math.max(0, n.y + h + ROOM_GAP - Math.min(...below.map(o => o.y))) : 0;
      if (dy) below.forEach(o => { this.shift(o, 0, dy); moved.push({ id: o.id, dx: 0, dy, x: o.x, y: o.y + dy }); });
    }
    if (w > w0) {
      const right = others.filter(o => o.y < n.y + h + 8 && o.y + nodeH(d, o) > n.y - 8 && o.x >= n.x + w0 - 8 && !moved.some(m => m.id === o.id));
      const dx = right.length ? Math.max(0, n.x + w + ROOM_GAP / 2 - Math.min(...right.map(o => o.x))) : 0;
      if (dx) right.forEach(o => { this.shift(o, dx, 0); moved.push({ id: o.id, dx, dy: 0, x: o.x + dx, y: o.y }); });
    }
    if (moved.length) pushes.set(id, moved);
  }

  collapse(id: string) {
    if (!this.open[id]) return;
    const { [id]: _gone, ...rest } = this.open; this.open = rest;
    this.edits.push(clearProperty(id, 'detail'));
    // it shrank back: return what it pushed, if those cards haven't been moved by hand since
    const list = pushes.get(id); if (!list) return;
    pushes.delete(id);
    const d = this.now();
    for (const m of list) { const o = d.nodes.find(x => x.id === m.id); if (o && o.x === m.x && o.y === m.y) this.shift(o, -m.dx, -m.dy); }
  }
}

export function toggleDetail(id: string, to?: 'compact' | 'expanded') {
  const doc = sysDoc();
  const cur = doc.detail[id] ?? 'compact', next = to ?? (cur === 'expanded' ? 'compact' : 'expanded');
  if (next === cur || !doc.nodes.some(x => x.id === id)) return;
  const d = new Detailing(doc);
  if (next === 'compact') d.collapse(id); else d.expand(id);
  apply(...d.edits);
}
const hasDetailToShow = (n: Node) => (detailOf(n) === 'tables' && !!n.tables?.length) || (detailOf(n) === 'endpoints' && !!n.endpoints?.length) || (hasSchemaDetail(n) && topicFields(n).length > 0);
/** Expand or collapse every node that has something to show. */
export function setAllDetail(to: 'compact' | 'expanded') {
  const doc = sysDoc(), d = new Detailing(doc);
  const ids = doc.nodes.filter(hasDetailToShow).sort((a, b) => a.y - b.y || a.x - b.x).map(n => n.id);
  if (to === 'expanded') for (const id of ids) d.expand(id);
  else {
    for (const id of [...ids].reverse()) d.collapse(id);
    // and any card left open that has nothing to show any more
    for (const id of Object.keys(doc.detail)) d.collapse(id);
  }
  if (d.edits.length) apply(...d.edits);
}

/** The toolbar's expand-all state (⇧Space and the button share it). */
export const useExpandAll = create(() => ({ on: false }));
export function toggleAllDetail() {
  const on = !useExpandAll.getState().on;
  useExpandAll.setState({ on });
  setAllDetail(on ? 'expanded' : 'compact');
}

// ---------- auto-organise ----------

/** Lay the diagram out in layers (sources on the left), animating every node to its place, then fit. */
export function organise() {
  const doc = sysDoc(), res = layeredLayout(doc), next = res.positions;
  if (doc.nodes.every(n => next[n.id].x === n.x && next[n.id].y === n.y)) { hint('Already organised', 1200); return; }
  const from = Object.fromEntries(doc.nodes.map(n => [n.id, { x: n.x, y: n.y }]));
  history.begin();
  // empty environments have no members to follow; give them their computed frame
  const empty = Object.keys(res.frames).filter(id => !doc.nodes.some(n => n.container === id) && !doc.containers.some(c => c.parent === id));
  if (empty.length) apply(...empty.map(id => { const f = res.frames[id]; return resize(id, f.w, f.h, { x: f.x, y: f.y }); }));
  // each frame of the animation moves every component a little further: by how far it still is from where it should be now
  animate(280, t => {
    const now = sysDoc();
    apply(...now.nodes.flatMap(n => {
      const a = from[n.id], b = next[n.id] ?? a; if (!a) return [];
      const dx = a.x + (b.x - a.x) * t - n.x, dy = a.y + (b.y - a.y) * t - n.y;
      return dx || dy ? [move(n.id, dx, dy, true)] : [];
    }));
  }, () => { history.end(); fitView(); });
}
