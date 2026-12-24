/** The free-form details panel: the selected shape's label, size and place in the drawing order. */
import { useState } from 'react';
import { useEditor } from '../../store/editor';
import * as history from '../../store/history';
import { Icon } from '../../ui/Icon';
import { useDoc } from '../shared';
import { groupSelected, hasContents, isWholeGroup, label, pickedFromGroup, remove, removeWithContents, restack, selectGroupOf, straighten, ungroupSelected } from './actions';
import { isLine } from '../../core/model';
import { definitionOf, findShape } from './model';
import { CanvasStyle } from './StylePanel';
import { PropertyFields } from './Properties';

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
          <p className="hint-line">Drag from the dot beside a shape to draw a line. Drag a shape onto a frame to put it inside. Select a shape to resize it by its handles. Press and hold on empty canvas, then drag, to select several.</p>
          <p className="hint-line">Select a shape or a line to style it from the toolbar above it. Below: this canvas's paper, and the look everything on it starts with.</p>
          <div className="cl-sec">Canvas style</div>
          <CanvasStyle />
        </div>
      </>
    );
  }
  const kind = definitionOf(shape)?.name ?? shape.definition;
  if (ids.length > 1) {
    const grouped = isWholeGroup(ids);
    return (
      <>
        <div className="head">
          <span className="k">{grouped ? 'Group' : 'Selection'}</span>
          <strong>{ids.length} shapes</strong>
          <span className="spacer" />
          <button type="button" className="icon danger" data-ff="delete" title="Delete" aria-label="Delete" onClick={remove}><Icon name="ic-trash" /></button>
        </div>
        <div className="tab">
          <div className="cl-rels">
            {grouped
              ? <button type="button" className="chip" data-ff="ungroup" onClick={ungroupSelected}>Ungroup (⇧⌘G)</button>
              : <button type="button" className="chip" data-ff="group" onClick={groupSelected}>Group (⌘G)</button>}
          </div>
          {grouped && <p className="hint-line">Click a shape in the group again, or ⌘-click it, to change just that shape.</p>}
          <div className="cl-sec">Order</div>
          <div className="cl-rels">
            <button type="button" className="chip" data-ff="front" onClick={() => restack('front')}>Bring to front</button>
            <button type="button" className="chip" data-ff="back" onClick={() => restack('back')}>Send to back</button>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="head">
        <span className="k">{ids.length > 1 ? `${ids.length} shapes` : kind}</span>
        <strong>{shape.label || kind}</strong>
        <span className="spacer" />
        <button type="button" className="icon danger" data-ff="delete" title="Delete" aria-label="Delete" onClick={remove}><Icon name="ic-trash" /></button>
      </div>
      <div className="tab">
        {pickedFromGroup(ids) && <div className="cl-rels" style={{ marginBottom: 10 }}>
          <button type="button" className="chip" data-ff="select-group" onClick={() => selectGroupOf(shape.id)}>Select its group (Esc)</button>
        </div>}
        <div className="props">
          <label className="wide">Label<LabelField key={shape.id} id={shape.id} value={shape.label ?? ''} /></label>
          {/* one visit to a field is one undo step */}
          <div style={{ display: 'contents' }} onFocus={() => history.begin()} onBlur={() => history.end()}>
            <PropertyFields key={'p' + shape.id} shape={shape} />
          </div>
        </div>
        {isLine(shape) && shape.bends.length > 0 && <div className="cl-rels" style={{ marginTop: 10 }}><button type="button" className="chip" data-ff="straighten" onClick={() => straighten(shape.id)}>Straighten</button></div>}
        {definitionOf(shape)?.canContain && hasContents(shape.id) && <>
          <div className="cl-sec">Contents</div>
          <p className="hint-line">Delete keeps what is inside this frame.</p>
          <div className="cl-rels"><button type="button" className="chip danger" data-ff="delete-all" onClick={() => removeWithContents(shape.id)}>Delete with contents</button></div>
        </>}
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
  // Shift+Enter for a new line, Enter to finish, as on the canvas
  const text = draft ?? value;
  return <textarea data-ff="label" className="textarea-field" value={text} placeholder="Type a label" rows={Math.min(6, Math.max(1, text.split('\n').length))}
    onFocus={() => history.begin()}
    onChange={e => { setDraft(e.target.value); label(id, e.target.value); }}
    onBlur={() => { setDraft(null); history.end(); }}
    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); } }} />;
}
