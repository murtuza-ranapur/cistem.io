/** The free-form canvas: every shape drawn from the core model, the empty state, and typing a label in place. */
import { useMemo } from 'react';
import { isLine } from '../../core/model';
import { linePoints } from '../../core/geometry';
import { useEditor, isSelected } from '../../store/editor';
import { Surface } from '../../ui/Surface';
import { InlineEdit, useDoc } from '../shared';
import { addShape, label, stopLabel } from './actions';
import { boxesOf, definitionOf, findShape } from './model';
import { FreeMarkers, LineView, ShapeView } from './ShapeView';
import { useFreeUi } from './ui';
import { useGestures } from './useGestures';

export function Canvas() {
  const d = useDoc('freeform');
  const selection = useEditor(s => s.selection);
  const g = useGestures();
  // where everything is drawn: worked out from the document, never stored
  const boxes = useMemo(() => boxesOf(d), [d]);

  return (
    <>
      <Surface id="ffSvg" worldId="ffWorld" label="Free-form diagram" defs={<FreeMarkers />}
        onPointerDown={g.onPointerDown} onPointerMove={g.onPointerMove} onPointerUp={g.onPointerUp} onDoubleClick={g.onDoubleClick}>
        {/* the list is the drawing order: the last shape is on top */}
        {d.shapes.map(s => {
          const on = isSelected(selection, 'shape', s.id);
          if (isLine(s)) return <LineView key={s.id} line={s} points={linePoints(d, s, id => boxes.get(id))} on={on} />;
          const box = boxes.get(s.id);
          return box ? <ShapeView key={s.id} shape={s} definition={definitionOf(s)} box={box} on={on} /> : null;
        })}
      </Surface>
      {!d.shapes.length && (
        <div id="ffEmpty">
          <strong>Empty free-form diagram</strong>
          <span>Add shapes from the left, or drag one onto the canvas.<br />Double-click a shape to type on it. Lines between shapes are coming next.</span>
          <button type="button" className="small primary" id="ffStart" onClick={() => addShape('rectangle')}>Add a rectangle</button>
        </div>
      )}
      <LabelEditor />
    </>
  );
}

/** The text box over a shape while its label is typed. */
function LabelEditor() {
  const id = useFreeUi(s => s.editing);
  const d = useDoc('freeform');
  const view = useEditor(s => s.view);
  const shape = id ? findShape(d, id) : undefined;
  const box = shape && boxesOf(d).get(shape.id);
  if (!shape || !box) return null;
  const width = Math.max(140, (box.width - 16) * view.k);
  return <InlineEdit key={shape.id} id="ffEdit" value={shape.label ?? ''} allowEmpty ariaLabel="Label"
    style={{ left: (box.x + box.width / 2) * view.k + view.x - width / 2, top: (box.y + box.height / 2) * view.k + view.y - 14, width, textAlign: 'center' }}
    onCommit={v => { stopLabel(); label(shape.id, v); }} onCancel={stopLabel} />;
}
