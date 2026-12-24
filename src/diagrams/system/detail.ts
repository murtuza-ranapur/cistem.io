/**
 * What an expanded node shows under its header — tables with their columns, endpoints, or a topic's fields —
 * laid out in node-local coordinates. Pure: the node view draws it and the foreign-key lines aim at its rows.
 */
import { NODE_H, EXP, detailOf, topicFields, foreignKeys, pathCols, wrapPath, type Doc, type Node } from '../../domain/model';
import { chipsExtra } from '../../kinds/system/chips';
import { MORE_H, fitList } from '../../kinds/system/cardSize';
import { trunc } from '../../lib/format';
import { nodeW } from './geometry';

export interface Tag { x: number; label: string; cls: string }
export type DetailItem =
  | { t: 'table'; y: number; h: number; name: string; count: string }
  | { t: 'row'; y: number; tags: Tag[]; nameX: number; name: string; pk?: boolean; type: string; anchor?: string }
  | { t: 'endpoint'; y: number; h: number; i: number; method: string; lines: string[]; path: string; meta: string }
  | { t: 'topic'; y: number; name: string }
  /** what is not drawn, when the list is too long for the card */
  | { t: 'more'; y: number; label: string };

const tagW = (label: string) => label.length * 6 + 8;
function tags(x: number, list: [string, string][]): { tags: Tag[]; x: number } {
  const out: Tag[] = [];
  for (const [label, cls] of list) { out.push({ x, label, cls }); x += tagW(label) + 4; }
  return { tags: out, x };
}

export function layoutDetail(n: Node, w: number): DetailItem[] {
  const items: DetailItem[] = [];
  let y = NODE_H + chipsExtra(n, w) + EXP.sectionPad;
  const dk = detailOf(n), shown = fitList(n, w), end = y + shown.height;
  if (dk === 'tables') {
    for (const t of (n.tables ?? []).slice(0, shown.items)) {
      const all = t.columns ?? [], cols = all.slice(0, shown.columns);
      items.push({ t: 'table', y, h: EXP.tableHead + cols.length * EXP.row + EXP.tablePad, name: t.name, count: `${all.length} cols` });
      let ry = y + EXP.tableHead + 12;
      for (const c of cols) {
        const tg = tags(20, [
          ...(c.pk ? [['PK', 'pk'] as [string, string]] : []),
          ...(c.references ? [['FK', 'fk'] as [string, string]] : []),
          ...(c.unique && !c.pk ? [['UQ', 'uq'] as [string, string]] : []),
          ...(c.index && !c.pk && !c.unique ? [['IX', 'ix'] as [string, string]] : []),
        ]);
        items.push({ t: 'row', y: ry, tags: tg.tags, nameX: tg.x, name: trunc(c.name, Math.max(6, (w - tg.x - 90) / 6.4)), pk: c.pk, type: c.type + (c.nullable ? '?' : ''), anchor: `${t.name}|${c.name}` });
        ry += EXP.row;
      }
      y += EXP.tableHead + cols.length * EXP.row + EXP.tablePad + EXP.tableGap;
    }
  } else if (dk === 'endpoints') {
    (n.endpoints ?? []).slice(0, shown.items).forEach((ep, i) => {
      const hc = ep.headers?.length ?? 0;
      const lines = wrapPath(ep.path ?? '', pathCols(w)), h = EXP.endpointRow + (lines.length - 1) * EXP.endpointWrap;
      items.push({ t: 'endpoint', y, h, i, method: ep.method, lines, path: ep.path ?? '', meta: [hc ? `${hc}h` : '', ep.req ? 'req' : '', ep.res ? 'res' : ''].filter(Boolean).join(' ') });
      y += h;
    });
  } else if (dk === 'topic' || dk === 'message') {
    const fields = topicFields(n);
    if (fields.length) {
      let rec = '';
      try { rec = JSON.parse(n.schema ?? '').name ?? ''; } catch { /* no record name */ }
      items.push({ t: 'topic', y, name: trunc(rec || 'value', (w - 28) / 7) });
      y += EXP.topicHead;
      for (const [fname, ftype] of fields.slice(0, shown.items)) {
        const tg = tags(22, n.key && n.key === fname ? [['KEY', 'pk']] : []);
        items.push({ t: 'row', y: y + 10, tags: tg.tags, nameX: tg.x, name: fname, type: ftype });
        y += EXP.topicRow;
      }
    }
  }
  if (shown.more) items.push({ t: 'more', y: end - MORE_H, label: shown.more });
  return items;
}

/** Foreign-key lines between table rows, where both ends are drawn expanded. */
export function fkPaths(doc: Doc): string[] {
  const anchors = new Map<string, { x: number; y: number; w: number }>();
  for (const n of doc.nodes) {
    if (doc.detail?.[n.id] !== 'expanded' || detailOf(n) !== 'tables') continue;
    const w = nodeW(doc, n);
    for (const it of layoutDetail(n, w)) if (it.t === 'row' && it.anchor) anchors.set(`${n.id}|${it.anchor}`, { x: n.x + 12, y: n.y + it.y - 4, w: w - 24 });
  }
  const out: string[] = [];
  for (const fk of foreignKeys(doc)) {
    const a = anchors.get(`${fk.from.node}|${fk.from.table}|${fk.from.col}`), b = anchors.get(`${fk.to.node}|${fk.to.table}|${fk.to.col}`);
    if (!a || !b) continue;
    // leave from the right edge of the row; within one node, loop outside the box back to the target row
    const ax = a.x + a.w, bx = b.x + b.w;
    if (fk.from.node === fk.to.node) out.push(`M${ax} ${a.y} C${ax + 22} ${a.y} ${bx + 22} ${b.y} ${bx} ${b.y}`);
    else { const bulge = Math.max(40, Math.abs(bx - ax) / 2); out.push(`M${ax} ${a.y} C${ax + bulge} ${a.y} ${b.x - bulge} ${b.y} ${b.x} ${b.y}`); }
  }
  return out;
}
