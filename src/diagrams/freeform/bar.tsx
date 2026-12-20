/**
 * What the free-form canvas gives a bottom bar (a narrow screen's toolbar): the actions for what is selected,
 * how to draw each choice, and the one thing that isn't an edit, typing a label.
 *
 * The actions themselves are worked out in src/actions. What is here is only their pictures: one per style
 * type, so a new field of a known type needs nothing, and a new type needs one line.
 */
import { kindDrawn } from './model';
import { catalogueFor } from '../../kinds';
import { useMemo, type ReactNode } from 'react';
import { actionsFor, type Action } from '../../actions/action';
import { select, useEditor } from '../../store/editor';
import type { Bar } from '../types';
import { useDoc } from '../shared';
import { apply, selectedShapes, startLabel } from './actions';
import { AlignGlyph, DashGlyph, FillGlyph, HatchGlyph, LookGlyph, MarkGlyph, PlaceGlyph, RouteGlyph, Swatches, swatchCss, WidthGlyph, words } from './stylePieces';

/** How a choice is drawn, by the style type of the action's field. */
const PICTURES: Record<string, (value: string, action: Action) => ReactNode> = {
  color: v => <span className="sb-dot" style={{ '--sw': swatchCss(v) } as React.CSSProperties} />,
  dash: v => <DashGlyph dash={v} />,
  width: v => <WidthGlyph width={v} />,
  font: v => <span className={'sb-font f-' + v}>Aa</span>,
  size: v => <span className="sb-size">{v[0].toUpperCase()}</span>,
  align: v => <AlignGlyph align={v} />,
  'label-position': v => <PlaceGlyph at={v} />,
  'fill-mode': v => <FillGlyph mode={v} />,
  'sketch-fill': v => <HatchGlyph fill={v} />,
  marker: (v, a) => <MarkGlyph kind={v} start={a.field?.name === 'startMarker'} />,
  look: v => <LookGlyph look={v} />,
  route: v => <RouteGlyph run={v} />,
  'yes-no': (_, a) => <span className={a.field?.name === 'italic' ? 'sb-i' : 'sb-b'}>{a.label[0]}</span>,
};
const typeOf = (a: Action) => a.field?.type ?? (a.id === 'colour' ? 'color' : '');

function Glyph({ action, value }: { action: Action; value: unknown }) {
  return <>{PICTURES[typeOf(action)]?.(String(value), action) ?? <span className="bar-word">{words(String(value))}</span>}</>;
}

/** The choices of one action: swatches for a colour, a switch for yes or no, a row of pictures for the rest. */
function Choices({ action, pick }: { action: Action; pick: (choice: unknown) => void }) {
  const name = action.field?.name ?? action.id;
  if (typeOf(action) === 'color') return <Swatches field={name} value={action.current} pick={pick} />;
  if (typeOf(action) === 'yes-no') return (
    <span className="sb-seg">
      <button type="button" data-style={name} data-value={String(!action.current)} className={action.current ? 'on' : ''} aria-pressed={!!action.current} aria-label={action.label} onClick={() => pick(!action.current)}><Glyph action={action} value={action.current} /></button>
    </span>
  );
  return (
    <span className="sb-seg">
      {action.choices.map(c => (
        <button type="button" key={String(c)} data-style={name} data-value={String(c)} className={action.current === c ? 'on' : ''} aria-pressed={action.current === c} aria-label={words(String(c))} onClick={() => pick(c)}><Glyph action={action} value={c} /></button>
      ))}
    </span>
  );
}

export function useBar(): Bar {
  const d = useDoc('freeform');
  const selection = useEditor(s => s.selection);
  // a shape its kind's layer draws is styled in that kind's panel, for now
  const drawn = kindDrawn(d);
  const ids = selection?.type === 'shape' ? selection.ids.filter(id => !drawn.has(id)) : [];
  const actions = useMemo(() => actionsFor(d, ids, catalogueFor(d)), [d, selection]);    // eslint-disable-line react-hooks/exhaustive-deps
  return {
    actions,
    tools: ids.length === 1 ? [{ id: 'label', label: 'Label', icon: <span className="bar-t">T</span>, run: () => startLabel(ids[0]) }] : [],
    run(action, choice) {
      apply(...action.edits(choice));
      if (!selectedShapes().length) select(null);          // what was selected is gone
    },
    Glyph, Choices,
  };
}
