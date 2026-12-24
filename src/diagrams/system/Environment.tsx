/**
 * An environment's frame, drawn for one shape by the canvas screen like any other shape (the "environment" renderer).
 *
 * What the frame says is read from the shape itself (`containerOf`). Where it is drawn is asked of the system: an
 * environment is as big as what is inside it, and while components are dragged it stays round where they were.
 */
import type { Box, Shape } from '../../core/model';
import { ancestry, type Doc, type Frame } from '../../domain/model';
import { containerOf, type SystemCanvas } from '../../kinds/system/convert';
import { sysOf } from '../../kinds/system/merge';
import { isSelected, useEditor } from '../../store/editor';
import type { Renderer } from '../freeform/renderers';
import { useFreeUi } from '../freeform/ui';
import { FrameView } from './FrameView';
import { computeFrames } from './geometry';
import { findNode } from './state';

type Moving = ReadonlyMap<string, { x: number; y: number }>;
let held: { moving: Moving; pinned: Record<string, { x: number; y: number }> | null } | undefined;
let framed: { doc: Doc; pinned: Record<string, { x: number; y: number }> | null; frames: Record<string, Frame> } | undefined;
/**
 * Every environment's frame now. While components are dragged, a frame is drawn round where they were: it does
 * not chase one pulled out of it. Worked out once for a diagram and a drag: every frame asks for the same.
 */
function framesNow(doc: Doc, moving: Moving | null | undefined): Record<string, Frame> {
  let pinned: Record<string, { x: number; y: number }> | null = null;
  if (moving) {
    if (held?.moving !== moving) {
      // a component whose environment is being moved goes with it: only one moved on its own is held where it was
      const alone = [...moving].filter(([id]) => { const n = findNode(doc, id); return n && !(n.container && moving.has(n.container)); });
      held = { moving, pinned: alone.length ? Object.fromEntries(alone.map(([id, b]) => [id, { x: b.x, y: b.y }])) : null };
    }
    pinned = held.pinned;
  }
  if (!framed || framed.doc !== doc || framed.pinned !== pinned) framed = { doc, pinned, frames: computeFrames(doc, pinned) };
  return framed.frames;
}

function EnvironmentFrame({ shape, box }: { shape: Shape; box: Box }) {
  const canvas = useEditor(s => s.open.doc) as SystemCanvas;
  const selected = useEditor(s => isSelected(s.selection, 'shape', shape.id));
  const moving = useFreeUi(s => s.moving), target = useFreeUi(s => s.dropInto === shape.id);
  // on a canvas that is not a system it is a frame where it was put
  const doc = canvas.kind === 'system' ? sysOf(canvas) : undefined;
  const f = (doc && framesNow(doc, moving)[shape.id]) ?? { x: box.x, y: box.y, w: box.width, h: box.height };
  const c = containerOf(shape);
  return <FrameView c={c} f={f} depth={doc ? ancestry(doc, shape.id).length - 1 : 0} selected={selected} target={target} />;
}

export const environmentFrame: Renderer = {
  draw: (shape, box) => <EnvironmentFrame shape={shape} box={box} />,
  writesLabel: true,
  paintsBody: true,
};
