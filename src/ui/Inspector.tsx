/** The details panel: opens for what's selected (or stays pinned / hidden), with the open diagram's panel inside. On a narrow screen, a sheet. */
import { useEffect, useRef } from 'react';
import { useEditor } from '../store/editor';
import { useUi, setPanelMode } from '../store/ui';
import { revealSelection } from '../store/commands';
import { diagram } from '../diagrams';
import { Icon, IconButton } from './Icon';
import { useNarrow } from './narrow';
import { Sheet } from './Sheet';

export function Inspector() {
  const kind = useEditor(s => s.open.kind);
  const selection = useEditor(s => s.selection);
  const { panelMode, panelHeld, panelQuietFor, panelOpen } = useUi();
  const m = diagram(kind);
  const narrow = useNarrow();
  const selKey = selection ? selection.type + ':' + selection.ids[0] : '';
  const quiet = panelQuietFor !== '' && panelQuietFor === selKey;
  const wanted = panelMode === 'hidden' ? false : panelMode === 'pinned' ? true : m.panelFor(selection) && (panelOpen || (!panelHeld && !quiet));

  // a different selection ends the "picked up by a drag" quiet spell
  useEffect(() => { if (panelQuietFor && panelQuietFor !== selKey) useUi.setState({ panelQuietFor: '' }); }, [selKey, panelQuietFor]);
  useEffect(() => { if (wanted !== panelOpen) useUi.setState({ panelOpen: wanted }); }, [wanted, panelOpen]);

  // keep whatever was selected out from under the panel once it has slid in
  const el = useRef<HTMLElement>(null);
  const lastSel = useRef('');
  const had = useRef('');
  useEffect(() => {
    // not while it is being dragged: the view must not move under a drag (and whoever is dragging it knows where it is)
    if (selKey && selKey !== lastSel.current && panelOpen && !useUi.getState().panelHeld) setTimeout(revealSelection, 230);
    lastSel.current = selKey;
  }, [selKey, panelOpen]);

  // on a narrow screen it was asked for, for what is selected: once that is let go of (or deleted), it goes too
  useEffect(() => { if (narrow && !selKey && had.current && panelMode === 'pinned') setPanelMode('hidden'); had.current = selKey; }, [narrow, selKey, panelMode]);

  const pinned = panelMode === 'pinned';
  // on a narrow screen it is a sheet that comes up from the bottom, with the canvas still in use behind it
  if (narrow) return (
    <Sheet id="inspector" label="Details" open={wanted} onClose={() => setPanelMode('hidden')} rests={[0.45, 1]}
      // the bottom bar is away while this is up, so what it offered for the selection is here
      actions={selection && <SheetActions key={kind} />}>
      <div id="sheetBody">{wanted && <m.Panel />}</div>
    </Sheet>
  );
  return (
    <aside id="inspector" ref={el} className={wanted ? '' : 'closed'} aria-label="Details"
      onTransitionEnd={e => { if (e.propertyName === 'width' && wanted) revealSelection(); }}>
      <div id="inspBar">
        <span>Details</span><span className="spacer" />
        <IconButton icon="ic-pin" label="Pin panel" data-panel="pin" className={pinned ? 'on' : ''}
          title={pinned ? 'Unpin — close when nothing is selected' : 'Pin — keep this panel open'}
          onClick={() => setPanelMode(pinned ? 'auto' : 'pinned')} />
        <IconButton icon="ic-close" label="Hide panel" data-panel="close" title="Hide panel (I)" onClick={() => setPanelMode('hidden')} />
      </div>
      <div id="sheetBody">{wanted && <m.Panel />}</div>
    </aside>
  );
}

/** Duplicate and delete for what is selected, as the bottom bar does them. Keyed by kind: each kind brings its own hooks. */
function SheetActions() {
  const m = diagram(useEditor(s => s.open.kind));
  const bar = m.useBar?.();
  const remove = bar?.actions.find(a => a.id === 'delete');
  return (
    <>
      <button type="button" className="icon sheet-act" data-sheet="duplicate" aria-label="Duplicate" onClick={() => m.duplicate()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
      </button>
      <button type="button" className="icon sheet-act danger" data-sheet="delete" aria-label="Delete" onClick={() => (remove && bar ? bar.run(remove) : m.remove())}><Icon name="ic-trash" /></button>
    </>
  );
}
