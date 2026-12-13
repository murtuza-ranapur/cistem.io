/**
 * The bar floating at the bottom of a narrow screen, in reach of a thumb, with the verdict and a fit button just
 * above it.
 *
 * With nothing selected it holds things to add. With something selected it holds what
 * can be done to it: the diagram's actions (src/actions), in groups; a group with choices opens a tray above the
 * bar. The bar knows nothing about shapes: it shows whatever actions it is given.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Action } from '../actions/action';
import { diagram } from '../diagrams';
import type { Tool } from '../diagrams/types';
import { use as addFromPalette, useSections } from '../palette/Palette';
import { mostUsed, setPaletteOpen, usePalette } from '../palette/store';
import { fitView } from '../store/commands';
import { useEditor } from '../store/editor';
import { setPanelMode, useUi } from '../store/ui';
import { panBy, setChrome, toScreen } from '../store/viewport';
import { styleGroups } from '../styles/fields';
import { Icon } from './Icon';
import { openMenu } from './Menu';

export function BottomBar() {
  const kind = useEditor(s => s.open.kind);
  const selected = useEditor(s => !!s.selection?.ids.length);
  // the canvas runs under all of this: tell the view how much of its top and bottom edge is floated over
  const bar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const top = document.getElementById('top')?.getBoundingClientRect().bottom ?? 0, under = bar.current!.getBoundingClientRect().top;
    setChrome(top + 12, innerHeight - under + 12);
    return () => setChrome(0, 0);
  }, []);
  const away = useUi(s => s.panelOpen);
  return (
    <>
      {!selected && !away && <Verdict />}
      <button type="button" id="fitBtn" className={'float-fit' + (away ? ' away' : '')} aria-label="Fit to view" title="Fit to view" onClick={() => fitView()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
      </button>
      {/* while the details sheet is up the bar is away: the sheet has the whole bottom of the screen, and its own delete */}
      <nav id="bar" ref={bar} className={away ? 'away' : undefined} inert={away} aria-label={selected ? 'What is selected' : 'Add to the diagram'}>
        {/* keyed by kind: each kind of diagram brings its own hooks */}
        {selected ? <ForSelection key={kind} /> : <ToAdd key={kind} />}
      </nav>
    </>
  );
}

/** How the diagram is doing, for a diagram that has a verdict: a chip floating just above the bar. */
/**
 * Just above the bar, on the left: how the diagram is doing. Where that depends on a lens (the system's load), the
 * same spot is its switch: off, a quiet chip that turns it on; on, the verdict, which opens what the lens offers.
 */
function Verdict() {
  const open = useEditor(s => s.open);
  const m = diagram(open.kind);
  return m.lens ? <LensChip key={open.kind} /> : <Plain />;
}
function Plain() {
  const open = useEditor(s => s.open);
  const v = diagram(open.kind).verdict(open.doc as never);
  return v && <span id="barVerdict" className={'float-verdict verdict ' + v.status} title={v.title}><span className="dot" /><span>{v.text}</span>{v.detail && <span className="lat">{v.detail}</span>}</span>;
}
function LensChip() {
  const open = useEditor(s => s.open);
  const m = diagram(open.kind), lens = m.lens!;
  const on = lens.useOn();
  const v = m.verdict(open.doc as never);
  if (!on || !v) return (
    <button type="button" id="barLens" className="float-verdict lens-off" aria-pressed={false} onClick={lens.toggle}><Icon name="ic-gauge" /><span>{lens.show}</span></button>
  );
  const menu = (el: HTMLElement) => openMenu(el, lens.label, [...(lens.more?.() ?? []), { label: lens.hide, id: 'l-hide', sep: true, run: lens.toggle }]);
  return (
    <button type="button" id="barVerdict" className={'float-verdict verdict ' + v.status} title={v.title} aria-haspopup="menu" onClick={e => menu(e.currentTarget)}>
      <span className="dot" /><span>{v.text}</span>{v.detail && <span className="lat">{v.detail}</span>}
    </button>
  );
}

const dots = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>;

function Button({ id, label, icon, on, danger, primary, run }: { id: string; label: string; icon: ReactNode; on?: boolean; danger?: boolean; primary?: boolean; run(el: HTMLElement): void }) {
  return (
    <button type="button" className={'bar-btn' + (on ? ' on' : '') + (danger ? ' danger' : '') + (primary ? ' primary' : '')} data-bar={id} aria-pressed={on} onClick={e => run(e.currentTarget)}>
      <span className="bar-ic">{icon}</span><span className="bar-label">{label}</span>
    </button>
  );
}

/** How many things to add sit beside the + on the bar. */
const TO_HAND = 4;

/**
 * Nothing selected: a + for everything that can be added, and beside it the few things kept to hand. Those are
 * the ones this kind of diagram pins (barTools), filled up with what you add most, so the bar is full on every
 * kind of diagram and nobody writes its list.
 */
function ToAdd() {
  const kind = useEditor(s => s.open.kind);
  const used = usePalette(s => s.use);
  const m = diagram(kind), items = useSections().flatMap(s => s.items);
  const pinned = (m.barTools ?? []).map(key => items.find(it => it.key === key)).filter(it => !!it);
  const toHand = [...pinned, ...mostUsed(items.filter(it => !pinned.includes(it)), used, TO_HAND)].slice(0, TO_HAND);
  return (
    <>
      <button type="button" className="bar-add" data-bar="add" aria-label="Add" title="Everything you can add" onClick={() => setPaletteOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      {toHand.map(it => <Button key={it.key} id={'add-' + it.key} label={it.label} icon={it.icon} run={() => addFromPalette(it)} />)}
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
  const hasDetails = m.panelFor(useEditor(s => s.selection));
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
      {hasDetails && <Button id="details" label="Details" primary icon={<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 12.5h8M8 16h5" /></svg>} run={() => setPanelMode('pinned')} />}
      {bar && groups.map(g => {
        // its picture: what the selection has now, from the first of its actions that isn't one more colour
        const mine = actions.filter(a => a.group === g.id), first = (g.id === 'colour' ? undefined : mine.find(a => a.field?.type !== 'color')) ?? mine[0] as Action;
        return <Button key={g.id} id={g.id} label={g.label} on={open === g.id} icon={<bar.Glyph action={first} value={first.current} />} run={() => setOpen(open === g.id ? null : g.id)} />;
      })}
      {tools.map(t => <Button key={t.id} id={t.id} label={t.label} icon={t.icon} run={() => { setOpen(null); t.run(); }} />)}
      <Button id="duplicate" label="Duplicate" icon={<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>} run={() => m.duplicate()} />
      <Button id="delete" label="Delete" danger icon={<Icon name="ic-trash" />} run={() => (remove && bar ? bar.run(remove) : m.remove())} />
      {/* one more thing to do is a button of its own; several go under More */}
      {arrange.length === 1 && <Button id={arrange[0].id} label={arrange[0].label} icon={dots} run={() => bar!.run(arrange[0])} />}
      {arrange.length > 1 && <Button id="more" label="More" icon={dots} run={el => openMenu(el, 'More', arrange.map(a => ({ label: a.label, id: 'b-' + a.id, run: () => bar!.run(a) })))} />}
    </>
  );
}
