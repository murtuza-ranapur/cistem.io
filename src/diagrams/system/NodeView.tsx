/** A component on the canvas: its card (a band in its kind's colour, then name, summary chips, load bar), expanded detail and connection ports. */
import { memo, useState } from 'react';
import { NODE_H, qty, typeDef, kindLabel, paletteCss, isSource, detailOf, nodeWidthFor, type Node } from '../../domain/model';
import { CHIP_LINE, chipRoom, chipsExtra, chipsOf, placeChips, type PlacedChip } from '../../kinds/system/chips';
import { nodeHeight } from '../../kinds/system/cardSize';
import type { NodeResult } from '../../domain/engine';
import { fmt, fmtMs, trunc } from '../../lib/format';
import { kindColour } from './geometry';
import { NoteBadge } from '../../notes/NoteBadge';
import { KindArt } from './KindArt';
import { setPanelUi } from './panel/ui';
import { layoutDetail, type DetailItem, type Tag } from './detail';

import type { EndpointCalls } from './endpointCalls';

interface Props {
  n: Node; expanded: boolean; r: NodeResult | undefined; load: boolean;
  selected: boolean; dragging: boolean; target: boolean; animate: boolean;
  calls?: EndpointCalls;
}

/** The band across the top of a card: its small icon and its kind. */
const BAND = 24, MARK = 16, KIND_X = 9 + MARK + 6;
/** The band's outline: the card's top corners, inside its border. */
const band = (w: number) => `M.75 ${BAND}V9A8.25 8.25 0 0 1 9 .75H${w - 9}A8.25 8.25 0 0 1 ${w - .75} 9V${BAND}Z`;

/** A chip: a pill with its text, or split into a quiet label and its value. Pointing at a cut one, or at "+N", tells the rest. */
function ChipView({ c, load }: { c: PlacedChip; load: boolean }) {
  const h = load ? 14 : 16, r = h / 2, y = c.line * CHIP_LINE, base = y + (load ? 10.8 : 11.8), x = c.x + .5, right = c.x + c.w - .5, split = c.x + c.labelW;
  return (
    <g className="chip">
      {(c.cut || c.more) && <title>{c.full}</title>}
      <rect className={c.more ? 'sumchip more' : c.label ? 'sumchip split' : 'sumchip'} x={x} y={y + .5} width={c.w - 1} height={h} rx={r} />
      {c.label
        ? <>
          <path className="chipval" d={`M${split} ${y + .5}H${right - r}A${r} ${r} 0 0 1 ${right - r} ${y + .5 + h}H${split}Z`} />
          <text className="chiplabel" x={c.x + 7} y={base}>{c.label}</text>
          <text className="chipvalue" x={(split + right - 2) / 2} y={base} textAnchor="middle">{c.text}</text>
        </>
        // centred, so a label a little narrower or wider than reckoned still sits evenly in its pill
        : <text x={c.x + c.w / 2} y={base} textAnchor="middle">{c.text}</text>}
    </g>
  );
}

function NodeViewImpl({ n, expanded, r, load, selected, dragging, target, animate, calls }: Props) {
  const [entering, setEntering] = useState(animate);
  const t = typeDef(n.kind), source = isSource(n);
  const detail = expanded ? 'expanded' : undefined;
  const w = nodeWidthFor(n, detail), h = nodeHeight(n, detail);
  const extra = expanded ? chipsExtra(n, w) : 0;   // what follows the chips moves down with their lines
  const util = r ? Math.min(1, Number.isFinite(r.util) ? r.util : 1) : 0;
  const cls = ['node', `k-${n.kind}`, `b-${t.behaviour}`, selected && 'sel', expanded && 'expanded', n.border === 'dashed' && 'dashed', paletteCss(n.color) && 'tinted', load && r?.status === 'crit' && 'crit', entering && 'enter', dragging && 'dragging', target && 'target'].filter(Boolean).join(' ');
  return (
    <g className={cls} data-node={n.id} transform={`translate(${n.x} ${n.y})`}
      style={{ '--kc': paletteCss(n.color) ?? kindColour(n.kind), '--nx': n.x + 'px', '--ny': n.y + 'px' } as React.CSSProperties}
      onAnimationEnd={e => { if (e.target === e.currentTarget) setEntering(false); }}>
      <title>{n.name}</title>
      <rect className="body" width={w} height={h} rx={9} />
      <path className="band" d={band(w)} />
      {n.logo ? <image className="nlogo" href={n.logo} x={8} y={(BAND - MARK - 2) / 2} width={MARK + 2} height={MARK + 2} preserveAspectRatio="xMidYMid meet" />
        : <KindArt kind={n.kind} x={9} y={(BAND - MARK) / 2} size={MARK} />}
      <text className="kind" x={KIND_X} y={16}>{kindLabel(n)}</text>
      {/* without the load model, the name and the chips spread over the card */}
      <text className="name" data-text="label" data-text-required x={12} y={load ? 40 : 43}>{trunc(n.name || '', (w - 24) / 7.2)}</text>
      <g className="sum" transform={`translate(12 ${load ? 46 : 54})`}>
        {placeChips(chipsOf(n, { open: expanded, load }), chipRoom(w), expanded).map(c => <ChipView key={`${c.line} ${c.x}`} c={c} load={load} />)}
      </g>
      {load && <g transform={extra ? `translate(0 ${extra})` : undefined}>
        <text className="stat" x={12} y={72}>{source ? `${fmt(qty(n.rps))} rps peak` : r ? (Number.isFinite(r.cap) ? `${fmt(r.load)} / ${fmt(r.cap)} rps · ${fmtMs(r.lat)}` : `${fmt(r.load)} rps · ${fmtMs(r.lat)}`) : ''}</text>
        {!source && Number.isFinite(r?.cap ?? 0) && <>
          <rect className="bar" x={12} y={78} width={w - 24} height={6} rx={3} />
          <rect className={'fill ' + (r?.status ?? 'ok')} x={12} y={78} width={(w - 24) * util} height={6} rx={3} />
          <text className={'stat pct' + (r?.lag ? ' lag' : '')} x={w - 12} y={72} textAnchor="end">{r ? (r.lag ? 'lag ↑' : Number.isFinite(r.util) ? Math.round(r.util * 100) + '%' : '∞') : ''}<title>{r?.lag ? `Falling behind: the backlog grows ${fmt(r.lag)} msg/s` : ''}</title></text>
        </>}
      </g>}
      <g className="detail">{expanded && <Detail n={n} w={w} calls={calls} />}</g>
      {detailOf(n) && (
        <g className="chev" data-toggle={n.id} transform={`translate(${w - 16} ${BAND / 2})${expanded ? ' rotate(180 0 0)' : ''}`}>
          <rect x={-10} y={-10} width={20} height={20} rx={5} />
          <path d="M-4 -2 L0 2 L4 -2" />
        </g>
      )}
      <NoteBadge md={n.notes} x={w} y={0} />
    </g>
  );
}

function Tags({ tags, y }: { tags: Tag[]; y: number }) {
  return <>{tags.map(t => (
    <g key={t.label}>
      <rect className={'tag ' + t.cls} x={t.x} y={y - 9} width={t.label.length * 6 + 8} height={12} rx={3} />
      <text className="tagt" x={t.x + 4} y={y}>{t.label}</text>
    </g>
  ))}</>;
}

function Detail({ n, w, calls }: { n: Node; w: number; calls?: EndpointCalls }) {
  const item = (it: DetailItem, i: number) => {
    switch (it.t) {
      case 'table': return (
        <g key={i}>
          <rect className="tbl" x={12} y={it.y} width={w - 24} height={it.h} rx={5} />
          <rect className="tblhead" x={12} y={it.y} width={w - 24} height={22} rx={5} />
          <text className="tname" x={20} y={it.y + 15}>{it.name}</text>
          <text className="tcount" x={w - 20} y={it.y + 15} textAnchor="end">{it.count}</text>
        </g>
      );
      case 'row': return (
        <g key={i}>
          <Tags tags={it.tags} y={it.y} />
          <text className={'col' + (it.pk ? ' pkcol' : '')} x={it.nameX} y={it.y}>{it.name}</text>
          <text className="ctype" x={w - (it.anchor ? 20 : 14)} y={it.y} textAnchor="end">{it.type}</text>
        </g>
      );
      case 'endpoint': {
        const on = calls?.hot.includes(it.i), rps = calls?.rps?.[it.i];
        return (
          <g key={i} className={'eprow' + (on ? ' hot' : '')} data-endpoint={it.i}>
            <title>{`${it.method} ${it.path}`}</title>
            <rect className="ephit" x={4} y={it.y - 1} width={w - 8} height={it.h} rx={4} />
            {on && <circle className="epdot" cx={10} cy={it.y + 8} r={3} />}
            <text className={'method m-' + it.method.toLowerCase()} x={16} y={it.y + 12}>{it.method}</text>
            {it.lines.map((l, k) => <text key={k} className="path" x={62} y={it.y + 12 + k * 14}>{l}</text>)}
            <text className="ctype" x={w - 14} y={it.y + 12} textAnchor="end">{rps != null ? (rps > 0 ? fmt(rps) + ' rps' : '—') : it.meta}</text>
          </g>
        );
      }
      case 'topic': return (
        <g key={i}>
          <text className="tname" x={14} y={it.y + 13}>{it.name}</text>
        </g>
      );
      // pressed, it selects the card like the rest of it; the panel then opens on the whole list
      case 'more': return (
        <g key={i} className="listmore" onPointerDown={() => setPanelUi({ tab: 'schema' })}>
          <rect x={12.5} y={it.y + 4.5} width={w - 25} height={19} rx={5} />
          <text x={w / 2} y={it.y + 17.5} textAnchor="middle">{it.label}</text>
        </g>
      );
    }
  };
  const top = NODE_H + chipsExtra(n, w) + 2;
  return <>
    <line className="sep" x1={12} y1={top} x2={w - 12} y2={top} />
    {layoutDetail(n, w).map(item)}
  </>;
}

const sameCalls = (a?: EndpointCalls, b?: EndpointCalls) => a === b || (!!a && !!b && a.hot.join() === b.hot.join() && (a.rps ?? []).join() === (b.rps ?? []).join());
const sameResult = (a?: NodeResult, b?: NodeResult) => a === b || (!!a && !!b && a.load === b.load && a.cap === b.cap && a.lat === b.lat && a.util === b.util && a.status === b.status && a.lag === b.lag);
/** Re-render only when this node, its result or its state changed (a drag redraws just the moved nodes). */
export const NodeView = memo(NodeViewImpl, (a, b) =>
  a.n === b.n && a.load === b.load && sameCalls(a.calls, b.calls) && a.expanded === b.expanded && a.selected === b.selected && a.dragging === b.dragging && a.target === b.target && sameResult(a.r, b.r));
