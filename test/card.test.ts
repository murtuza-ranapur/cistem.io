import assert from 'node:assert/strict';
import { chipsExtra, chipsOf, placeChips } from '../src/kinds/system/chips';
import { componentProperties } from '../src/kinds/system/index';
import { fitList, nodeHeight } from '../src/kinds/system/cardSize';
import { EXP, NODE_H, TYPES, makeNode, nodeWidthFor, type Kind } from '../src/domain/model';
import { drawerSays, fitDrawer } from '../src/kinds/system/drawer';
import type { NodeResult } from '../src/domain/engine';
import { layoutDetail } from '../src/diagrams/system/detail';

const said = (kind: Kind, over: object = {}, how = {}) => chipsOf({ kind, ...TYPES[kind].defaults, ...over }, how).map(c => (c.label ? `${c.label}|${c.value}` : c.value));
const ep = (method: string, path: string) => ({ method, path, headers: [], req: '', res: '' });
const table = (name: string, cols = 3) => ({ name, columns: Array.from({ length: cols }, (_, i) => ({ name: 'c' + i, type: 'text', pk: !i, nullable: false })) });

// ---- what each kind says ----
assert.deepEqual(said('queue', { partitions: 12, key: 'userId', cluster: 'msk' }), ['12 partitions', 'key|userId', 'cluster|msk']);
assert.deepEqual(said('queue', { partitions: 1 }), ['1 partition']);
assert.deepEqual(said('sqs', { key: 'orderId' }), ['standard'], 'a group only means something to a FIFO queue');
assert.deepEqual(said('sqs', { fifo: true, key: 'orderId' }), ['FIFO', 'group|orderId']);
assert.deepEqual(said('service', { endpoints: [ep('POST', '/refunds')] }), ['POST|/refunds']);
assert.deepEqual(said('service', { endpoints: [ep('GET', '/a'), ep('POST', '/a')] }), ['2 endpoints'], 'no counts by method');
assert.deepEqual(said('db', { tables: [table('payments')] }), ['payments']);
assert.deepEqual(said('db', { tables: [table('payments'), table('refunds')] }), ['2 tables', 'payments', 'refunds']);
assert.deepEqual(said('cache'), ['eviction|allkeys-lru']);
assert.deepEqual(said('entry'), ['Web', 'App']);
for (const k of ['cdn', 'mongodb', 'flink', 'lb', 'apigw']) assert.deepEqual(said(k), [], k + ' has only load numbers, which stay off the card');

// ---- with load shown, the number behind the bar comes first ----
const load = { load: true };
assert.deepEqual(said('service', { endpoints: [ep('GET', '/a'), ep('POST', '/a')] }, load), ['3 instances', '2 endpoints']);
assert.deepEqual(['db', 'mongodb', 'flink', 'cdn'].map(k => said(k, {}, load)[0]), ['1 replica', '2 secondaries', '4 slots', 'hits|90%']);
assert.deepEqual(said('db', { replicas: 0 }, load), []);
assert.deepEqual(said('lb', {}, load), []);

// ---- open, a card does not repeat its list ----
assert.deepEqual(said('db', { tables: [table('payments'), table('refunds')] }, { open: true }), ['2 tables']);
assert.deepEqual(said('service', { endpoints: [ep('POST', '/refunds')] }, { open: true }), ['1 endpoint']);
// ---- which chips there are is said where a component is defined, not here ----
{
  const said = (kind: Kind) => componentProperties(kind).filter(p => p.said).map(p => p.name);
  assert.deepEqual(said('queue'), ['partitions', 'key', 'cluster']);
  assert.deepEqual(said('sqs'), ['fifo', 'key']);
  assert.deepEqual(said('service'), ['endpoints', 'instances']);
  assert.equal(componentProperties('sqs').find(p => p.name === 'key')!.said!.label, 'group', 'a type can say a property its own way');
  assert.ok(Object.keys(TYPES).every(k => componentProperties(k).filter(p => p.said?.underLoad).length <= 1), 'one number explains a load bar');
}
console.log('card: what each kind says');

// ---- fitting ----
{
  const topic = chipsOf({ kind: 'queue', partitions: 100, key: 'merchantAccountIdentifier', cluster: 'msk-prod-eu' });
  const shut = placeChips(topic, 216);
  assert.equal(shut[1].label, 'key', 'the label is never cut');
  assert.ok(shut[1].cut && shut[1].text.endsWith('…') && shut[1].full === 'key merchantAccountIdentifier');
  assert.ok(shut[2].more && shut[2].text === '+1' && shut[2].full === 'cluster msk-prod-eu');
  const open = placeChips(topic, 216, true);
  assert.deepEqual(open.map(c => c.text), ['100 partitions', 'merchantAccountIdentifier', 'msk-prod-eu'], 'open, all in full');
  assert.ok(open.at(-1)!.line > 0, 'on more lines');

  const path = placeChips(chipsOf({ kind: 'service', endpoints: [ep('POST', '/v1/merchants/{merchantId}/payments/{id}/refunds')] }), 170)[0];
  assert.ok(path.text.startsWith('…') && path.text.endsWith('/refunds'), 'a path keeps its end: ' + path.text);

  const db = chipsOf({ kind: 'db', tables: Array.from({ length: 12 }, (_, i) => table('table_' + i)) });
  const narrow = placeChips(db, 200), wide = placeChips(db, 400);
  for (const p of [narrow, wide]) assert.equal(p.length - 2 + Number(p.at(-1)!.text), 12, '+N counts the tables not named');
  assert.ok(wide.length > narrow.length, 'a wider card names more');
  assert.deepEqual(placeChips(db, 90).map(c => c.text), ['12 tables'], 'no "+12" when none is named');
  // nothing is ever drawn past the room, or over its neighbour
  for (let room = 136; room < 700; room += 7) for (const list of [topic, db]) for (const isOpen of [false, true]) {
    const p = placeChips(list, room, isOpen);
    p.forEach((c, i) => { assert.ok(c.x + c.w <= room + .01, `${c.text} runs past ${room}`); if (i && p[i - 1].line === c.line) assert.ok(c.x > p[i - 1].x + p[i - 1].w); });
    if (!isOpen) assert.ok(p.every(c => c.line === 0), 'closed, one line');
  }
  console.log('card: chips that do not fit');
}

// ---- an opened card's list stays inside it ----
{
  const cases = {
    'many tables': makeNode('db', 0, 0, { tables: Array.from({ length: 12 }, (_, i) => table('t' + i, 5)) }),
    'one huge table': makeNode('db', 0, 0, { tables: [table('wide', 80), table('b')] }),
    'many endpoints': makeNode('service', 0, 0, { endpoints: Array.from({ length: 60 }, (_, i) => ep('GET', '/v1/things/' + i)) }),
    'many fields': makeNode('queue', 0, 0, { key: 'k'.repeat(40), cluster: 'c'.repeat(30), schema: JSON.stringify({ type: 'record', name: 'E', fields: Array.from({ length: 70 }, (_, i) => ({ name: 'f' + i, type: 'string' })) }) }),
  };
  for (const [name, n] of Object.entries(cases)) {
    const w = nodeWidthFor(n, 'expanded'), h = nodeHeight(n, 'expanded'), items = layoutDetail(n, w), last = items.at(-1)!;
    assert.ok(h <= EXP.max && h > EXP.max - 140, `${name}: ${h} tall`);
    assert.ok(last.t === 'more' && /^\+\d+ more .* in the details panel$/.test(last.label), name);
    for (const it of items) assert.ok(it.y + ('h' in it ? it.h : 0) <= h, `${name}: a row past the end of the card`);
  }
  assert.match(fitList(cases['one huge table'], 300).more, /^\+\d+ more columns, \+1 more table /);
  const few = makeNode('db', 0, 0, { tables: [table('a'), table('b')] });
  assert.equal(fitList(few, 300).more, '');
  assert.equal(nodeHeight(few, 'expanded'), NODE_H + 20 + 2 * (22 + 48 + 8) + 10, 'a short list is as tall as it was');
  assert.equal(nodeHeight(cases['many fields'], undefined), NODE_H);
  assert.ok(chipsExtra(cases['many fields'], 280) > 0);
  console.log('card: an opened list stays inside');
}

// ---- the load drawer: what it says, and what of it fits ----
{
  const at = (load: number, cap: number, more: Partial<NodeResult> = {}): NodeResult => { const util = cap === Infinity ? 0 : cap ? load / cap : load ? Infinity : 0; return { load, cap, util, status: util >= 1 ? 'crit' : util >= .7 ? 'warn' : 'ok', lat: 150, cum: 150, ...more }; };
  const line = (r: NodeResult | undefined, peak?: number) => { const s = drawerSays(r, peak)!; return [s.lead, s.rest[0], s.latency, s.fill, s.over].join('|'); };
  assert.equal(line(at(5000, 6000)), `83%|5.0k of 6.0k rps|150ms|${5 / 6}|false`);
  assert.equal(line(at(8500, 6000)), '142%|2.5k rps too many|150ms|1|true');
  assert.equal(line(at(6000, 6000)), '100%|at its limit|150ms|1|true');
  assert.equal(line(at(5999, 6000)).split('|')[0], '99%', 'not full until it is');
  assert.equal(line(at(1, 100000)).split('|')[0], '<1%');
  assert.equal(line(at(5000, 3200, { status: 'warn', pull: true, lag: 1800 })), 'Behind|+1.8k every second||1|false', 'falling behind is not failing');
  assert.equal(line(at(5000, 0)), 'No capacity|for 5.0k rps||1|true');
  assert.equal(line(at(5000, Infinity)), '5.0k|rps|150ms||false', 'nothing to fill without a limit');
  assert.equal(line(undefined, 5000), '5.0k|rps at peak|||false');
  assert.equal(drawerSays(undefined), null);
  assert.ok(fitDrawer(drawerSays(at(5000, 6000))!, 200).latency, 'all of it on a card as wide as its type');
  for (const r of [at(5000, 6000), at(8500, 6000), at(8.5e6, 6e3), at(5000, 3200, { lag: 1800 }), at(5000, 0)]) for (let w = 140; w < 500; w += 5) {
    const s = drawerSays(r)!, p = fitDrawer(s, w);
    assert.ok(p.width <= w - 32 || !p.rest, `${s.lead} runs past ${w}`);
  }
  console.log('card: the load drawer');
}
