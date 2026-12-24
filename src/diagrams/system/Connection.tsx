/**
 * A connection, drawn for one line by the canvas screen (the "call" renderer). Where it runs is the screen's to
 * say: a smooth sweep from card to card unless it is set to run another way. What the system adds is its look:
 * red when what it calls is overloaded, dashed where it crosses an environment, its own widths and colours.
 */
import type { ConnectorShape } from '../../core/model';
import { callOf, type SystemCanvas } from '../../kinds/system/convert';
import { sysOf } from '../../kinds/system/merge';
import { isSelected, useEditor } from '../../store/editor';
import { useLoadView } from '../../store/loadView';
import type { DrawnLine, LineRenderer } from '../freeform/renderers';
import { cardsAreDrawn } from './Card';
import { EdgeLine } from './EdgeView';
import { resultsOf } from './state';

function Connection({ line, drawn }: { line: ConnectorShape; drawn: DrawnLine }) {
  const canvas = useEditor(s => s.open.doc) as SystemCanvas;
  const load = useLoadView(s => s.on);
  const selected = useEditor(s => isSelected(s.selection, 'shape', line.id));
  const e = callOf(line);
  // on a canvas that is not a system there is no load to show, and no environment to cross
  const results = canvas.kind === 'system' ? resultsOf(sysOf(canvas)) : undefined;
  return <EdgeLine id={line.id} geo={{ d: drawn.d, mid: drawn.middle, len: drawn.length }} selected={selected}
    crit={!!results && load && results.nodes[e.to]?.status === 'crit'} cross={!!results?.crossings?.[line.id]} animate={cardsAreDrawn()}
    style={{ line: e.line, color: e.color, width: e.width, arrows: e.arrows }} />;
}

export const callLine: LineRenderer = { draw: (line, drawn) => <Connection line={line} drawn={drawn} /> };
