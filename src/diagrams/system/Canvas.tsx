/**
 * The system drawing, as a layer of the canvas screen (see src/diagrams/freeform/kindView.ts): environments,
 * connections and components, foreign keys, connection labels, and what a gesture shows while it lasts. What a press
 * on it means is in view.tsx. Also here: dropping a component or a logo onto the canvas, renaming in place.
 */
import { useEffect, useMemo, useRef } from 'react';
import { ancestry, typeDef, TYPES, NODE_H, ICON, qty, paletteCss, edgeCalls, CONTAINER_COLORS, type ContainerColor, type Doc, type Kind } from '../../domain/model';
import { hasNotes, notePreview } from '../../domain/notes';
import { fmt, fmtCalls } from '../../lib/format';
import { useEditor, isSelected } from '../../store/editor';
import { toWorld, toScreen, pointerWorld } from '../../store/viewport';
import { imageIn } from '../../lib/logo';
import { isTyping } from '../../lib/browser';
import { useLoadView } from '../../store/loadView';
import { appFromLogo, logoOnto } from './logo';
import { hint } from '../../store/ui';
import { InlineEdit } from '../shared';
import { setRenaming, useSysUi } from './gestureUi';
import { useFreeUi } from '../freeform/ui';
import { computeFrames, cachedEdgeGeometry, nodeW, overlapsNode, type EdgeGeometry } from './geometry';
import { fkPaths } from './detail';
import { addContainer, addNode } from './actions';
import { edit, findNode, resultsOf, selectedNodeIds, useSysDoc, primaryPart } from './state';
import { FrameView } from './FrameView';
import { NodeView, type EndpointCalls } from './NodeView';
import { EdgeLabel, EdgeLine, labelBox, wrap, type LabelLines } from './EdgeView';

export const DEFS = <>
  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--edge)" /></marker>
  <marker id="arrowCrit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--crit)" /></marker>
  {(Object.keys(CONTAINER_COLORS) as ContainerColor[]).map(c => (
    <marker key={c} id={'arrow-' + c} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={paletteCss(c)!} /></marker>
  ))}
  <marker id="arrowSel" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--sel)" /></marker>
  <marker id="crow" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto"><path d="M1 1L11 6L1 11M1 6H11" fill="none" stroke="var(--fk)" strokeWidth="1.3" /></marker>
  <filter id="lift" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#000" floodOpacity="0.18" /></filter>
</>;

/** Rename a component in place (Enter on a selected component, or a double click). */
export const requestRename = (id: string) => setRenaming(id);

/** Everything a system diagram draws, under the canvas screen's own shapes. */
export function SysLayer() {
  const doc = useSysDoc();
  const selection = useEditor(s => s.selection);
  const results = resultsOf(doc);
  const load = useLoadView(st => st.on);
  const picked = primaryPart(doc, selection);
  const selectedEdgeId = picked?.part === 'edge' ? picked.id : null;
  const epCalls = useMemo(() => endpointCalls(doc, results, selectedEdgeId, load), [doc, results, selectedEdgeId, load]);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; }, []);
  // while components are dragged, an environment is drawn round where they were: it does not chase one pulled out of it
  const moving = useFreeUi(s => s.moving), dropInto = useFreeUi(s => s.dropInto);
  // the component a connection being drawn would be let go on: the canvas screen's drag says which
  const joining = useFreeUi(s => s.drawing?.over ?? null);
  const pinned = useMemo(() => {
    if (!moving) return null;
    // a component whose environment is being moved goes with it: only one moved on its own is held where it was
    const alone = [...moving].filter(([id]) => { const n = findNode(doc, id); return n && !(n.container && moving.has(n.container)); });
    return alone.length ? Object.fromEntries(alone.map(([id, b]) => [id, { x: b.x, y: b.y }])) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving]);
  const frames = useMemo(() => computeFrames(doc, pinned), [doc, pinned]);
  useDrops();

  // ---------- drawing ----------
  const ordered = useMemo(() => [...doc.containers].sort((a, b) => ancestry(doc, a.id).length - ancestry(doc, b.id).length), [doc]);
  const primary = picked?.part === 'node' ? picked.id : null;
  // the primary selected node is drawn last, so it sits on top
  const nodes = primary ? [...doc.nodes.filter(n => n.id !== primary), ...doc.nodes.filter(n => n.id === primary)] : doc.nodes;
  const animate = mounted.current;
  const edges = useMemo(() => edgeItems(doc), [doc]);
  const selectedEdge = selectedEdgeId;
  const fks = useMemo(() => fkPaths(doc), [doc]);
  return (
    <g id="sysLayer">
      <g id="frames">
        {ordered.map(c => frames[c.id] && (
          <FrameView key={c.id} c={c} f={frames[c.id]} depth={ancestry(doc, c.id).length - 1}
            selected={isSelected(selection, 'shape', c.id)} target={dropInto === c.id} />
        ))}
      </g>
      <EdgeLines doc={doc} items={edges} selected={selectedEdge} animate={animate} load={load} />
      <g id="nodes">
        {nodes.map(n => (
          <NodeView key={n.id + ':' + n.kind} n={n} expanded={doc.detail?.[n.id] === 'expanded'} r={results.nodes[n.id]} load={load}
            selected={isSelected(selection, 'shape', n.id)} dragging={!!moving?.has(n.id)}
            target={joining === n.id} animate={animate} calls={epCalls[n.id]} />
        ))}
      </g>
      <g id="fks">{fks.map((d, i) => <path key={i} className="fk" d={d} markerEnd="url(#crow)" />)}</g>
      <EdgeLabels doc={doc} items={edges} selected={selectedEdge} load={load} />
    </g>
  );
}

/** What a blank system diagram says. */
export function SysEmpty() {
  const doc = useSysDoc();
  return !doc.nodes.length && !doc.containers.length && !doc.notes?.length ? <div id="emptyState"><strong>Blank canvas</strong><span>Drag a component in from the left, or load the example.</span></div> : null;
}

/** The text box for renaming a component in place. */
export function SysOverlay() {
  const renaming = useSysUi(s => s.renaming);
  return renaming ? <Rename id={renaming} stage={() => document.getElementById('ffSvg')?.parentElement?.getBoundingClientRect()} close={() => setRenaming(null)} /> : null;
}

/** Drop a component or an environment from the rail, or an image (a logo) from anywhere; paste an image. */
function useDrops() {
  useEffect(() => {
    const stage = document.getElementById('ffSvg')?.parentElement; if (!stage) return;
    let lit: Element | null = null;
    const light = (el: Element | null) => { if (el === lit) return; lit?.classList.remove('logo-drop'); lit = el; lit?.classList.add('logo-drop'); };
    const nodeAt = (ev: DragEvent) => document.elementFromPoint(ev.clientX, ev.clientY)?.closest<SVGGElement>('[data-node]') ?? null;
    const files = (ev: DragEvent) => !!ev.dataTransfer?.types.includes('Files');
    const over = (ev: DragEvent) => {
      ev.preventDefault(); if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
      stage.classList.add('dropping');
      light(files(ev) ? nodeAt(ev) : null);
    };
    const leave = () => { stage.classList.remove('dropping'); light(null); };
    const drop = (ev: DragEvent) => {
      ev.preventDefault(); leave();
      const w = toWorld(ev.clientX, ev.clientY), dt = ev.dataTransfer;
      const image = imageIn(dt);
      if (image) {
        const id = nodeAt(ev)?.dataset.node;
        if (id) void logoOnto([id], image); else void appFromLogo(image, w);
        return;
      }
      if (files(ev)) { hint('Drop an image to use it as a logo', 2200); return; }
      if (dt?.getData('text/container')) { addContainer('cloud', w.x - 130, w.y - 70); return; }
      const kind = dt?.getData('text/kind') as Kind | undefined;
      if (kind && TYPES[kind]) addNode(kind, w.x - typeDef(kind).w / 2, w.y - NODE_H / 2);
    };
    // paste an image: onto the selected components, or as a new Application where the pointer is
    const paste = (ev: ClipboardEvent) => {
      if (ev.defaultPrevented || isTyping(ev.target) || isTyping(document.activeElement)) return;
      const image = imageIn(ev.clipboardData); if (!image) return;
      ev.preventDefault();
      const ids = selectedNodeIds();
      if (ids.length) void logoOnto(ids, image); else void appFromLogo(image, pointerWorld());
    };
    stage.addEventListener('dragover', over); stage.addEventListener('dragleave', leave); stage.addEventListener('drop', drop);
    document.addEventListener('paste', paste);
    return () => {
      stage.removeEventListener('dragover', over); stage.removeEventListener('dragleave', leave); stage.removeEventListener('drop', drop);
      document.removeEventListener('paste', paste);
    };
  }, []);
}

interface EdgeItem { e: Doc['edges'][number]; geo: EdgeGeometry }
function edgeItems(doc: Doc): EdgeItem[] {
  return doc.edges.flatMap(e => {
    const a = findNode(doc, e.from), b = findNode(doc, e.to);
    return a && b ? [{ e, geo: cachedEdgeGeometry(doc, a, b) }] : [];
  });
}

/** Connection curves (drawn under the nodes). */
function EdgeLines({ doc, items, selected, animate, load }: { doc: Doc; items: EdgeItem[]; selected: string | null; animate: boolean; load: boolean }) {
  const results = resultsOf(doc);
  return <g id="edges">{items.map(({ e, geo }) => (
    <EdgeLine key={e.id} id={e.id} geo={geo} selected={selected === e.id} crit={load && results.nodes[e.to]?.status === 'crit'} cross={!!results.crossings?.[e.id]} animate={animate}
      style={{ line: e.line, color: e.color, width: e.width, arrows: e.arrows }} />
  ))}</g>;
}

/**
 * Connection labels (over the nodes): the person's label, the endpoint called, the rps carried (load view) and,
 * when asked, the notes. Text someone wrote always shows; computed text is hidden where it would be cramped.
 */
function EdgeLabels({ doc, items, selected, load }: { doc: Doc; items: EdgeItem[]; selected: string | null; load: boolean }) {
  const results = resultsOf(doc);
  return <g id="labels">{items.map(({ e, geo }) => {
    const cross = results.crossings?.[e.id] || 0, isSel = selected === e.id;
    const label = e.label?.trim() || undefined, eps = endpointLabels(doc, e);
    const lines: LabelLines = {
      label,
      endpoints: eps.length ? eps : undefined,
      rps: load ? `${fmtCalls(edgeCalls(e))}× · ${fmt(results.edges[e.id] || 0)} rps` + (cross ? ` · +${cross}ms` : '') : undefined,
      notes: e.showNotes && hasNotes(e.notes) ? wrap(notePreview(e.notes, 400)) : undefined,
    };
    if (!lines.label && !lines.endpoints && !lines.rps && !lines.notes) return null;
    const box = labelBox(lines);
    const written = !!label || !!lines.notes;
    // computed labels are decoration (the panel has the number): hide one that's cramped or would land on a node
    const hidden = !isSel && !written && (geo.len < box.w + 36 || overlapsNode(doc, { x: geo.mid.x - box.w / 2, y: geo.mid.y - box.h / 2, w: box.w, h: box.h }));
    return <EdgeLabel key={e.id} id={e.id} lines={lines} x={geo.mid.x} y={geo.mid.y} selected={isSel} hidden={hidden} colour={paletteCss(e.color)} />;
  })}</g>;
}

/** The endpoints a connection calls, as label lines: each one when there are one or two, else how many. */
function endpointLabels(doc: Doc, e: Doc['edges'][number]): string[] {
  const all = findNode(doc, e.to)?.endpoints ?? [];
  const eps = (e.endpoints ?? []).map(x => all[x.i]).filter(Boolean);
  return eps.length > 2 ? [`${eps.length} endpoints`] : eps.map(ep => `${ep.method} ${ep.path}`);
}

/**
 * For each expanded service: the endpoints the selected connection calls (highlighted), and with the load view
 * on, the rps each endpoint receives from all its callers (a connection's rps split by its per-endpoint calls).
 */
function endpointCalls(doc: Doc, results: ReturnType<typeof resultsOf>, selectedEdge: string | null, load: boolean): Record<string, EndpointCalls> {
  const out: Record<string, EndpointCalls> = {};
  for (const n of doc.nodes) {
    if (doc.detail?.[n.id] !== 'expanded' || !n.endpoints?.length) continue;
    const sel = selectedEdge ? doc.edges.find(e => e.id === selectedEdge && e.to === n.id) : undefined;
    let rps: number[] | null = null;
    if (load) {
      rps = n.endpoints.map(() => 0);
      for (const e of doc.edges) {
        if (e.to !== n.id || !e.endpoints?.length) continue;
        const total = edgeCalls(e), carried = results.edges[e.id] || 0;
        if (total > 0) for (const x of e.endpoints) if (x.i < rps.length) rps[x.i] += carried * qty(x.calls) / total;
      }
    }
    out[n.id] = { hot: sel?.endpoints?.map(x => x.i) ?? [], rps };
  }
  return out;
}

/** Rename a component in place (double-click, or Enter). An empty name keeps the old one. */
function Rename({ id, stage: stageRect, close }: { id: string; stage: () => DOMRect | undefined; close: () => void }) {
  const doc = useSysDoc(), view = useEditor(s => s.view);
  const n = findNode(doc, id);
  const stage = stageRect();
  if (!n || !stage) return null;
  const s = toScreen(n.x + 12 + ICON + 9, n.y + 26);
  return (
    <InlineEdit id="renameBox" ariaLabel="Rename" value={n.name}
      style={{ left: s.x - stage.left, top: s.y - stage.top - 12, width: Math.max(120, (nodeW(doc, n) - 60) * view.k) }}
      onCommit={v => { if (v !== n.name) edit(d => { const x = findNode(d, id); if (x) x.name = v; }); close(); }}
      onCancel={close} />
  );
}
