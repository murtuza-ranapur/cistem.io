/**
 * The bar along the bottom of a narrow screen, in reach of a thumb.
 *
 * With nothing selected it holds things to add, and the diagram's verdict. With something selected it holds what
 * can be done to it: the diagram's actions (src/actions), in groups; a group with choices opens a tray above the
 * bar. The bar knows nothing about shapes: it shows whatever actions it is given.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Action } from '../actions/action';
import { diagram } from '../diagrams';
import type { Tool } from '../diagrams/types';
import { use as addFromPalette, useSections } from '../palette/Palette';
import { setPaletteOpen } from '../palette/store';
import { useEditor } from '../store/editor';
import { useLoadView } from '../store/loadView';
import { togglePanel } from '../store/ui';
import { panBy, toScreen } from '../store/viewport';
import { styleGroups } from '../styles/fields';
import { Icon } from './Icon';
import { openMenu } from './Menu';

export function BottomBar() {
  const kind = useEditor(s => s.open.kind);
  const selected = useEditor(s => !!s.selection?.ids.length);
  return (
    <nav id="bar" aria-label={selected ? 'What is selected' : 'Add to the diagram'}>
      {/* keyed by kind: each kind of diagram brings its own hooks */}
      {selected ? <ForSelection key={kind} /> : <ToAdd key={kind} />}
    </nav>
  );
}

function Button({ id, label, icon, on, danger, run }: { id: string; label: string; icon: ReactNode; on?: boolean; danger?: boolean; run(el: HTMLElement): void }) {
  return (
    <button type="button" className={'bar-btn' + (on ? ' on' : '') + (danger ? ' danger' : '')} data-bar={id} aria-pressed={on} onClick={e => run(e.currentTarget)}>
      <span className="bar-ic">{icon}</span><span className="bar-label">{label}</span>
    </button>
  );
}

/** Nothing selected: the palette, the few things this diagram keeps to hand, and how the diagram is doing. */
function ToAdd() {
  const open = useEditor(s => s.open);
  useLoadView(s => s.on);   // the system verdict follows the load switch
  const m = diagram(open.kind), items = useSections().flatMap(s => s.items);
  const pinned = (m.barTools ?? []).map(key => items.find(it => it.key === key)).filter(it => !!it);
  const v = m.verdict(open.doc as never);
  return (
    <>
      <Button id="add" label="Add" icon={<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>} run={() => setPaletteOpen(true)} />
      {pinned.map(it => <Button key={it.key} id={'add-' + it.key} label={it.label} icon={it.icon} run={() => addFromPalette(it)} />)}
      {v && <span className={'bar-verdict verdict ' + v.status} title={v.title}><span className="dot" /><span>{v.text}</span>{v.detail && <span className="lat">{v.detail}</span>}</span>}
    </>
  );
}

/** Something selected: its actions in groups, then duplicate, delete, and the rest under "more". */
function ForSelection() {
  const m = diagram(useEditor(s => s.open.kind));
  const bar = m.useBar?.();
  const actions = bar?.actions ?? [];
  const [open, setOpen] = useState<string | null>(null);
  // groups in the order style is always shown in, and only those the selection has
  const groups = styleGroups.filter(g => actions.some(a => a.group === g.id));
  const inOpen = actions.filter(a => a.group === open);
  useEffect(() => { if (open && !inOpen.length) setOpen(null); }, [open, inOpen.length]);
  // the tray must not sit on what it is changing: when it opens, the view slides up until the selection is clear of it
  const tray = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { open: doc, selection } = useEditor.getState(), box = selection && m.selectionBox?.(doc.doc as never, selection);
    if (!tray.current || !box) return;
    const over = toScreen(box.x, box.y + box.h).y + 24 - tray.current.getBoundingClientRect().top;
    if (over > 0) panBy(0, -over);
  }, [open]);    // eslint-disable-line react-hooks/exhaustive-deps
  const remove = actions.find(a => a.id === 'delete'), arrange = actions.filter(a => a.group === 'arrange');
  const tools: Tool[] = bar?.tools ?? [];
  return (
    <>
      {open && bar && (
        <div id="barTray" ref={tray} role="group" aria-label={groups.find(g => g.id === open)?.label}>
          {inOpen.map(a => (
            <div className="tray-row" key={a.id}>
              {inOpen.length > 1 && <span className="tray-cap">{a.label}</span>}
              <bar.Choices action={a} pick={c => bar.run(a, c)} />
            </div>
          ))}
        </div>
      )}
      {bar && groups.map(g => {
        // its picture: what the selection has now, from the first of its actions that isn't one more colour
        const mine = actions.filter(a => a.group === g.id), first = (g.id === 'colour' ? undefined : mine.find(a => a.field?.type !== 'color')) ?? mine[0] as Action;
        return <Button key={g.id} id={g.id} label={g.label} on={open === g.id} icon={<bar.Glyph action={first} value={first.current} />} run={() => setOpen(open === g.id ? null : g.id)} />;
      })}
      {tools.map(t => <Button key={t.id} id={t.id} label={t.label} icon={t.icon} run={() => { setOpen(null); t.run(); }} />)}
      <Button id="duplicate" label="Duplicate" icon={<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>} run={() => m.duplicate()} />
      <Button id="delete" label="Delete" danger icon={<Icon name="ic-trash" />} run={() => (remove && bar ? bar.run(remove) : m.remove())} />
      <Button id="more" label="More" icon={<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>}
        run={el => openMenu(el, 'More', [
          ...arrange.map(a => ({ label: a.label, id: 'b-' + a.id, run: () => bar!.run(a) })),
          { label: 'Details panel', id: 'b-details', sep: arrange.length > 0, run: togglePanel },
        ])} />
    </>
  );
}
