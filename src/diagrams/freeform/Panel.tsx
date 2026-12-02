/** The free-form details panel: the selected shape's label, size and place in the drawing order. */
import { useState } from 'react';
import { useEditor } from '../../store/editor';
import * as history from '../../store/history';
import { Icon } from '../../ui/Icon';
import { useDoc } from '../shared';
import { label, remove, restack } from './actions';
import { boxesOf, definitionOf, findShape } from './model';

export function Panel() {
  const d = useDoc('freeform');
  const sel = useEditor(s => s.selection);
  const title = useEditor(s => s.meta.title);
  const ids = sel?.type === 'shape' ? sel.ids : [];
  const shape = ids.length ? findShape(d, ids[0]) : undefined;
  if (!shape) {
    return (
      <>
        <div className="head"><span className="k">Free-form</span><strong>{title}</strong></div>
        <div className="tab">
          <p className="hint-line">Add shapes from the palette on the left, or drag one onto the canvas. Drag a shape to move it; double-click it to type on it.</p>
          <p className="hint-line">Early version: lines, resizing, and dropping shapes into a frame are coming next.</p>
        </div>
      </>
    );
  }
  const box = boxesOf(d).get(shape.id), kind = definitionOf(shape)?.name ?? shape.definition;
  return (
    <>
      <div className="head">
        <span className="k">{ids.length > 1 ? `${ids.length} shapes` : kind}</span>
        <strong>{shape.label || kind}</strong>
        <span className="spacer" />
        <button type="button" className="icon danger" data-ff="delete" title="Delete" aria-label="Delete" onClick={remove}><Icon name="ic-trash" /></button>
      </div>
      <div className="tab">
        <div className="props">
          <label className="wide">Label<LabelField key={shape.id} id={shape.id} value={shape.label ?? ''} /></label>
        </div>
        {box && <p className="hint-line" data-ff="size">Drawn {Math.round(box.width)} × {Math.round(box.height)} at {Math.round(box.x)}, {Math.round(box.y)}{box.width > shape.size.width ? '. Wider than its own size, to fit the label.' : ''}</p>}
        <div className="cl-sec">Order</div>
        <div className="cl-rels">
          <button type="button" className="chip" data-ff="front" onClick={() => restack('front')}>Bring to front</button>
          <button type="button" className="chip" data-ff="forward" onClick={() => restack('forward')}>Forward</button>
          <button type="button" className="chip" data-ff="backward" onClick={() => restack('backward')}>Backward</button>
          <button type="button" className="chip" data-ff="back" onClick={() => restack('back')}>Send to back</button>
        </div>
      </div>
    </>
  );
}

/** Edits the label as you type; one visit to the field is one undo step. */
function LabelField({ id, value }: { id: string; value: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input type="text" data-ff="label" value={draft ?? value} placeholder="Type a label"
    onFocus={() => history.begin()}
    onChange={e => { setDraft(e.target.value); label(id, e.target.value); }}
    onBlur={() => { setDraft(null); history.end(); }}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}
