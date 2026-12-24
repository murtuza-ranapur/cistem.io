/**
 * A component's card, drawn for one shape by the canvas screen like any other shape (the "component" renderer).
 *
 * What the card shows is read from the shape itself (`componentOf`); what the system adds is asked for here: the
 * load it carries, whether a connection is being drawn onto it, which endpoints the selected connection calls.
 */
import { useMemo } from 'react';
import type { Box, Shape } from '../../core/model';
import { componentOf, type SystemCanvas } from '../../kinds/system/convert';
import { sysOf } from '../../kinds/system/merge';
import { isSelected, useEditor } from '../../store/editor';
import { useLoadView } from '../../store/loadView';
import type { Renderer } from '../freeform/renderers';
import { useFreeUi } from '../freeform/ui';
import { endpointCalls } from './endpointCalls';
import { NodeView } from './NodeView';
import { partOf, resultsOf } from './state';

/** Whether the system's drawing is already up: a card added after that glides in; those drawn with it do not. */
let drawn = false;
export const cardsDrawn = (yes: boolean) => { drawn = yes; };
export const cardsAreDrawn = () => drawn;

function ComponentCard({ shape, box }: { shape: Shape; box: Box }) {
  // the card is drawn where its box is (a card being dragged is where the drag has it)
  const n = useMemo(() => ({ ...componentOf(shape), x: box.x, y: box.y }), [shape, box.x, box.y]);
  const canvas = useEditor(s => s.open.doc) as SystemCanvas;
  const load = useLoadView(s => s.on);
  const selected = useEditor(s => isSelected(s.selection, 'shape', shape.id));
  // the connection that is selected, if one is: its endpoints light up on the card it calls
  const picked = useEditor(s => (s.selection?.type === 'shape' ? s.selection.ids[0] : null));
  const dragging = useFreeUi(s => !!s.moving?.has(shape.id)), target = useFreeUi(s => s.drawing?.over === shape.id);
  // on a canvas that is not a system there is no load to show
  const doc = canvas.kind === 'system' ? sysOf(canvas) : undefined, results = doc && resultsOf(doc);
  const expanded = shape.properties?.detail === 'expanded';
  const calls = doc && results && expanded ? endpointCalls(doc, results, partOf(doc, picked) === 'edge' ? picked : null, load)[shape.id] : undefined;
  return <NodeView n={n} expanded={expanded} r={results?.nodes[shape.id]} load={!!doc && load} selected={selected} dragging={dragging} target={target} animate={drawn} calls={calls} />;
}

export const componentCard: Renderer = {
  draw: (shape, box) => <ComponentCard shape={shape} box={box} />,
  writesLabel: true,
  paintsBody: true,
};
