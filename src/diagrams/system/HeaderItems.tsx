/** System-only header items: the total load (click: go to the clients) and expand-all. */
import { isSource, totalRps } from '../../domain/model';
import { fmt } from '../../lib/format';
import { selectOne } from '../../store/editor';
import { revealSelection } from '../../store/commands';
import { hint, setPanelMode } from '../../store/ui';
import { isNarrow } from '../../ui/narrow';
import type { Lens } from '../types';
import { IconButton } from '../../ui/Icon';
import { toggleAllDetail, useExpandAll } from './actions';
import { focusInPanel } from './panel/ui';
import { sysDoc, useSysDoc } from './state';
import { loadOn, toggleLoadView, useLoadView } from '../../store/loadView';

/** Go to where the load is set: each call selects the next client and puts the cursor in its rps. */
let nextClient = 0;
export function goToClients() {
  const clients = sysDoc().nodes.filter(isSource);
  if (!clients.length) { hint('Add a Clients component — its peak rps is the load'); return; }
  selectOne('shape', clients[nextClient++ % clients.length].id);
  revealSelection();
  if (isNarrow()) setPanelMode('pinned');      // a narrow screen keeps the details away until asked
  focusInPanel('input[data-path="rps"]', 260);
}

/** Peak load: the sum of every client's rps. Click to go to the clients. */
export function LoadButton() {
  const doc = useSysDoc();
  const on = useLoadView(st => st.on);
  if (!on) return null;
  return (
    <button type="button" id="totalRps" className="total" title="Peak load: the sum of every client's rps. Click to go to the clients." onClick={goToClients}>
      <span className="tlabel">Load</span><strong id="totalVal">{fmt(totalRps(doc))}</strong><span className="unit">rps</span>
    </button>
  );
}

/** The load model as something a narrow screen can switch: see DiagramModule.lens. */
export const loadLens: Lens = {
  label: 'Load', show: 'Show load', hide: 'Hide load',
  useOn: () => useLoadView(st => st.on),
  on: loadOn,
  toggle: toggleLoadView,
  more: () => [
    { label: `Peak load: ${fmt(totalRps(sysDoc()))} rps`, id: 'l-peak', disabled: true },
    { label: 'Go to the clients', id: 'l-clients', run: goToClients },
  ],
};

/** Show or hide the load model (rps, capacity, utilisation, the verdict) — remembered in this browser. */
export function LoadToggle() {
  const on = useLoadView(st => st.on);
  return <IconButton id="loadToggle" icon="ic-gauge" label={on ? 'Hide load' : 'Show load'} title={`${on ? 'Hide' : 'Show'} the load model: rps, capacity and utilisation (L)`}
    className={on ? 'active' : ''} aria-pressed={on} onClick={toggleLoadView} />;
}

export function SystemTools() {
  return <><LoadToggle /><ExpandAllButton /></>;
}

export function ExpandAllButton() {
  const on = useExpandAll(s => s.on);
  return <IconButton id="expandAll" icon="ic-expand" label="Expand all" title="Expand all schemas (⇧Space)" className={on ? 'active' : ''} onClick={toggleAllDetail} />;
}
