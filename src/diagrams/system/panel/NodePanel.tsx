/** A component's panel: Details (what it is, and its load model), its schema for types with detail, its notes, and Style (how its card looks). */
import type { PropertyDefinition } from '../../../core/model';
import { CONTAINER_KINDS, LOAD_FIELDS, kindLabel, ancestry, detailOf, isAsync, isSource, nodeWidthFor, qty, totalRps, typeDef, type Doc, type Node } from '../../../domain/model';
import { TEXT, cardText } from '../../../kinds/system/cardText';
import { fmt, fmtMs } from '../../../lib/format';
import { activate, peek, tabs, useTabs } from '../../../store/tabs';
import { openMenu } from '../../../ui/Menu';
import { duplicateSelection } from '../../../store/commands';
import { removeShapes } from '../../freeform/actions';
import { KindArtIcon } from '../KindArt';
import { editParts, resultsOf, selectedNodeIds, useSysDoc } from '../state';
import { PropertyFields } from '../../freeform/Properties';
import { useDoc } from '../../shared';
import { SelectField, TextField, setField } from './controls';
import { usePanelUi, setPanelUi } from './ui';
import { ItemNotes, NotesLabel } from '../../../notes/ItemNotes';
import { SchemaTab } from './SchemaTab';
import { useLoadView } from '../../../store/loadView';
import { LogoField } from './LogoField';
import { Seg, StyleRow, Swatches } from './StyleControls';
import { kindColour } from '../geometry';
import { seqOf } from '../../../kinds/sequence/merge';

const SCHEMA_LABEL: Record<string, string> = { endpoints: 'Endpoints', tables: 'Tables', topic: 'Topic', message: 'Message' };

export function NodePanel({ n }: { n: Node }) {
  const tab = usePanelUi(s => s.tab);
  const kind = /^[\w-]+$/.test(n.kind) ? n.kind : 'service';
  const dk = detailOf(n);
  const load = useLoadView(st => st.on);
  return (
    <>
      <div className="head nhead">
        <span className="nh-tile" style={{ '--kc': `var(--c-${kind})` } as React.CSSProperties}>{n.logo ? <img src={n.logo} alt="" /> : <KindArtIcon kind={n.kind} />}</span>
        <span className="nh-text"><span className="k" style={{ color: `var(--c-${kind})` }}>{kindLabel(n)}</span><strong>{n.name}</strong></span>
        <span className="spacer" />
        {/* what is done to the whole component, out of the way of its fields */}
        <button type="button" className="icon" data-action="node-more" aria-haspopup="menu" aria-label="More" title="More"
          onClick={e => openMenu(e.currentTarget, n.name, [
            { label: 'Duplicate', id: 'n-duplicate', run: () => { duplicateSelection(); } },
            { label: 'Delete', id: 'n-delete', danger: true, sep: true, run: () => removeShapes([n.id]) },
          ])}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>
        </button>
      </div>
      <div className="tabs">
        <button type="button" data-tab="capacity" className={tab === 'capacity' ? 'on' : ''} onClick={() => setPanelUi({ tab: 'capacity' })}>{load ? 'Capacity' : 'Details'}</button>
        {dk && <button type="button" data-tab="schema" className={tab === 'schema' ? 'on' : ''} onClick={() => setPanelUi({ tab: 'schema' })}>{SCHEMA_LABEL[dk] ?? 'Detail'}{count(n, dk) > 0 && <span className="tab-n">{count(n, dk)}</span>}</button>}
        <button type="button" data-tab="notes" className={tab === 'notes' ? 'on' : ''} onClick={() => setPanelUi({ tab: 'notes' })}><NotesLabel value={n.notes ?? ''} /></button>
        <button type="button" data-tab="style" className={tab === 'style' ? 'on' : ''} onClick={() => setPanelUi({ tab: 'style' })}>Style</button>
      </div>
      {tab === 'notes' ? <ItemNotes type="shape" id={n.id} value={n.notes ?? ''} />
        : tab === 'schema' && dk ? <SchemaTab n={n} />
        : tab === 'style' ? <StyleTab n={n} /> : <CapacityTab n={n} />}
      <AppearsIn nodeId={n.id} />
    </>
  );
}

/** How many endpoints or tables it has, for the tab that lists them. */
const count = (n: Node, detail: string) => (detail === 'endpoints' ? n.endpoints?.length : detail === 'tables' ? n.tables?.length : 0) ?? 0;

/** One group of fields in the panel, under a small heading. */
function Group({ title, aside, id, rows, children }: { title: string; aside?: string; id?: string; rows?: boolean; children: React.ReactNode }) {
  return <section className={'pgroup' + (rows ? ' rows' : '')} id={id}><h5>{title}{aside && <span>{aside}</span>}</h5>{children}</section>;
}

export const KindIcon = ({ kind, colour }: { kind: string; colour?: string }) => (
  <svg style={{ stroke: colour ?? `var(--c-${kind})`, fill: 'none', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }}><use href={`#ic-${kind}`} /></svg>
);

/** Environment picker options, indented by depth; `exclude` hides an environment and what's inside it. */
export function containerOptions(doc: Doc, exclude: string | null = null): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const walk = (parent: string | null) => {
    for (const c of doc.containers) {
      if ((c.parent ?? null) !== parent || (exclude && ancestry(doc, c.id).includes(exclude))) continue;
      out.push({ value: c.id, label: '  '.repeat(ancestry(doc, c.id).length - 1) + `${c.name} · ${CONTAINER_KINDS[c.kind].label}` });
      walk(c.id);
    }
  };
  walk(null);
  return out;
}

/** Under a text the card says in full: how much of it the card shows. */
function CardLines({ n, expanded }: { n: Node; expanded: boolean }) {
  const total = cardText(n, nodeWidthFor(n, expanded ? 'expanded' : undefined), true).total;
  if (!total) return null;
  return <p className="wide md-lines">{total > TEXT.open ? `The card shows ${TEXT.open} of ${total} lines when it is opened; all of it is here.` : total > TEXT.closed ? `${total} lines: the card shows ${TEXT.closed} until it is opened.` : `${total} of ${TEXT.closed} lines on the card.`}</p>;
}

function CapacityTab({ n }: { n: Node }) {
  const doc = useSysDoc();
  const load = useLoadView(st => st.on);
  const opts = containerOptions(doc);
  const label = (v: string) => opts.find(o => o.value === v)?.label ?? v;
  const cap = resultsOf(doc).nodes[n.id]?.cap;
  // its fields are its shape's properties, as the shape's definition on this canvas offers them
  const shape = useDoc('system').shapes.find(s => s.id === n.id);
  // what is said in full on the card (its description) has a place of its own, at the end of who it is
  const inFull = (p: PropertyDefinition) => !!p.said?.block;
  const underLoad = (p: PropertyDefinition) => LOAD_FIELDS.has(p.name), other = (p: PropertyDefinition) => !LOAD_FIELDS.has(p.name) && !inFull(p);
  const hasLoadFields = typeDef(n.kind).fields.some(f => LOAD_FIELDS.has(f.key));
  const numbers = isSource(n)
    ? <p className="note">Peak requests per second these clients send. The diagram is tested at the sum of all clients — {fmt(totalRps(doc))} rps — shown in the top bar.</p>
    : <Stats doc={doc} id={n.id} />;
  return (
    <div className="tab">
      <Group title="Identity" rows>
        <div className="props">
          <TextField path="name" label="name" wide value={n.name} required />
          {shape && <PropertyFields shape={shape} only={other} />}
          <div className="wide env-field">
            <SelectField path="container" label="Environment" wide value={n.container ?? ''} empty="No environment" options={opts.map(o => o.value)} labelOf={label} />
            {/* closed, the field reads as where it is: the path of names, then the kind. Open, the list is the indented tree */}
            <span className="env-shown" aria-hidden="true">{n.container ? <><span className="env-path">{envPath(doc, n.container)}</span><span className="env-kind">{CONTAINER_KINDS[doc.containers.find(c => c.id === n.container)!.kind].label}</span></> : <span className="env-path">No environment</span>}</span>
          </div>
          {isSource(n) && <Platforms n={n} />}
          {shape && <PropertyFields shape={shape} only={inFull} />}
          <CardLines n={n} expanded={shape?.properties?.detail === 'expanded'} />
        </div>
      </Group>
      {hasLoadFields && shape && (
        <Group title="Load model" aside={load ? undefined : 'hidden on the canvas'} id="loadSection">
          <div className="props load-props"><PropertyFields shape={shape} only={underLoad} /></div>
          {!load && <p className="note">{cap !== undefined && Number.isFinite(cap) && !isSource(n) && <>Handles up to <b>{fmt(cap)} rps</b>. </>}Turn on load with the gauge in the top bar (L) to see it on the canvas.</p>}
        </Group>
      )}
      {load && numbers}
    </div>
  );
}

/** The names from the outermost environment down to this one: "AWS › acq-edge". */
const envPath = (doc: Doc, id: string) => ancestry(doc, id).reverse().map(c => doc.containers.find(x => x.id === c)?.name ?? c).join(' › ');

/** How its card looks: a logo, a colour, the border. */
function StyleTab({ n }: { n: Node }) {
  return (
    <div className="tab">
      <Group title="Logo"><div className="props"><LogoField n={n} /></div></Group>
      <Group title="Card"><div className="props"><NodeStyle n={n} /></div></Group>
    </div>
  );
}

/** Card style: a colour instead of the type's, and a dashed border (e.g. for something you don't run). Applies to every selected component. */
function NodeStyle({ n }: { n: Node }) {
  const targets = () => { const ids = selectedNodeIds(); return ids.includes(n.id) ? ids : [n.id]; };
  const apply = (f: (x: Node) => void) => { editParts(targets().map(id => [id, f] as const)); };
  return (
    <>
      <StyleRow label="Colour">
        <Swatches attr="color" value={n.color} fallback={kindColour(n.kind)} defaultLabel={`Default for ${typeDef(n.kind).label}`}
          onPick={c => apply(x => { if (c) x.color = c; else delete x.color; })} />
      </StyleRow>
      <StyleRow label="Border">
        <Seg attr="border" value={n.border === 'dashed' ? 'dashed' : 'solid'} options={[['solid', 'Solid'], ['dashed', 'Dashed']] as const}
          onPick={v => apply(x => { if (v === 'dashed') x.border = 'dashed'; else delete x.border; })} />
      </StyleRow>
    </>
  );
}

function Platforms({ n }: { n: Node }) {
  const ps = n.platforms || [];
  const flip = (p: string) => setField('platforms', ps.includes(p) ? ps.filter(x => x !== p) : [...ps, p]);
  return (
    <label className="wide">Platforms
      <div className="chips">
        {['web', 'app'].map(p => <button type="button" key={p} data-platform={p} className={ps.includes(p) ? 'on' : ''} onClick={() => flip(p)}>{p === 'web' ? 'Web' : 'App'}</button>)}
      </div>
    </label>
  );
}

/** Hours as days or hours, for how long a backlog can grow. */
const dur = (h: number) => !Number.isFinite(h) ? 'never' : h >= 48 ? `${(h / 24).toFixed(h >= 240 ? 0 : 1)} days` : h >= 1 ? `${h.toFixed(h >= 10 ? 0 : 1)} hours` : `${Math.max(1, Math.round(h * 60))} minutes`;

/** Load / capacity / utilisation / latency tiles; they follow the fields as you type. */
function Stats({ doc, id }: { doc: Doc; id: string }) {
  const r = resultsOf(doc).nodes[id]; if (!r) return null;
  const n = doc.nodes.find(x => x.id === id);
  const pct = Number.isFinite(r.util) ? Math.round(r.util * 100) : 100;
  return (
    <>
      <div className="stats">
        <div className="stat-tile"><div className="l">Load</div><div className="v">{fmt(r.load)} <small>rps</small></div></div>
        <div className="stat-tile"><div className="l">Capacity</div><div className="v">{fmt(r.cap)} <small>rps</small></div></div>
        <div className={'stat-tile ' + r.status}><div className="l">Utilisation</div><div className="v">{Number.isFinite(r.util) ? pct + '%' : '∞'}</div></div>
        <div className="stat-tile"><div className="l">{r.async ? 'Latency · after publish' : 'Effective latency'}</div><div className="v">{r.lat >= 1e4 ? fmtMs(r.lat) : <>{r.lat.toFixed(1)} <small>ms</small></>}</div></div>
        <div className={'meter ' + r.status}><i style={{ width: Math.min(100, pct) + '%' }} /></div>
      </div>
      {n && n.msgPerPartition !== undefined && isAsync(n) && (
        <p className="note" id="partitionCap">Capacity is <b>{fmt(qty(n.partitions))} partitions × {fmt(qty(n.msgPerPartition))} msg/s</b>. Add partitions to scale the topic (Topic tab).</p>
      )}
      {r.lag ? (
        <p className="note warn-note" id="consumerLag"><b>Falling behind: the backlog grows {fmt(r.lag)} msg/s</b> ({fmt(r.lag * 3600)} an hour). It pulls at its own pace, so it doesn’t fail; messages just wait longer in the topic.{' '}
          {r.lossAfter !== undefined ? <>If this rate lasts, unread messages start expiring after <b>{dur(r.lossAfter)}</b> (the topic’s retention).</> : 'Set the topic’s retention to see when messages would start expiring.'}
          {' '}Add instances{r.idle ? '' : ' or partitions'} to catch up.</p>
      ) : r.pull ? (
        <p className="note" id="consumerPull">Pulls from the topic at its own pace: if it can’t keep up, messages wait in the topic as lag instead of failing.</p>
      ) : null}
      {r.idle ? (
        <p className="note warn-note" id="idleConsumers"><b>{fmt(r.idle)} of {fmt(qty(n?.instances))} instances sit idle:</b> it reads {fmt(qty(n?.instances) - r.idle)} partition{qty(n?.instances) - r.idle === 1 ? '' : 's'}, and a consumer group uses one instance per partition. Add partitions to the topic to scale this consumer.</p>
      ) : null}
      <p className="note headroom">Headroom {Number.isFinite(r.cap) ? fmt(Math.max(0, r.cap - r.load)) + ' rps' : 'unlimited'}. Latency inflates as utilisation climbs (M/M/1 approximation).</p>
    </>
  );
}

/** Open sequences that use this component (as a linked lifeline). */
function AppearsIn({ nodeId }: { nodeId: string }) {
  const list = useTabs(s => s.list);
  const me = list.find(t => t.key === tabs().active);
  if (!me || me.kind !== 'system') return null;
  const seqs = list.flatMap(t => {
    if (t.kind !== 'sequence') return [];
    const p = peek(t.key);
    if (p?.open.kind !== 'sequence') return [];
    const u = p.open.doc.uses;
    if (!u || !((u.id && u.id === me.cloudId) || (u.tab && u.tab === me.key))) return [];
    return seqOf(p.open.doc).participants.some(x => x.ref === nodeId) ? [{ key: t.key, title: p.title }] : [];
  });
  if (!seqs.length) return null;
  return (
    <div className="appears"><span>Appears in</span>
      {seqs.map(s => <button type="button" key={s.key} className="chip" data-opentab={s.key} onClick={() => void activate(s.key)}>⇅ {s.title}</button>)}
    </div>
  );
}
