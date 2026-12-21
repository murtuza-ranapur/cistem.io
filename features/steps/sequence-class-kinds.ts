import { Given, Then, When } from '@cucumber/cucumber';
import { setStyle } from '../../src/core/edits';
import { withClasses } from '../../src/kinds/class/merge';
import assert from 'node:assert/strict';
import { changeAll, openEditor } from '../../src/core/editor';
import { lifelinePlace, moveTo, movesWith, putIn, rowPlace } from '../../src/kinds/sequence/steps';
import { isLine, shapeById, type ConnectorShape, type Shape } from '../../src/core/model';
import { brokenRules } from '../../src/core/rules';
import { parseSeq, type SeqDoc } from '../../src/domain/seq';
import { parseCls, type ClassDoc } from '../../src/domain/cls';
import { kinds } from '../../src/kinds';
import { sequence, sequenceBlueprints } from '../../src/kinds/sequence';
import * as seq from '../../src/kinds/sequence/convert';
import { classes, classBlueprints } from '../../src/kinds/class';
import * as cls from '../../src/kinds/class/convert';
import type { CoreWorld } from './world';

const sequences = new WeakMap<CoreWorld, SeqDoc>(), classDocs = new WeakMap<CoreWorld, ClassDoc>();
const plain = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => v === null ? undefined : v));
/** A block's closing row has an id today that nothing reads; a canvas names it after its block. */
const endsNamed = (doc: SeqDoc): SeqDoc => { const open: string[] = []; return { ...doc, rows: doc.rows.map(r => r.t === 'open' ? (open.push(r.id), r) : r.t === 'close' ? { ...r, id: seq.endOf(open.pop()!) } : r) }; };

Given('this sequence as a canvas:', function (this: CoreWorld, text: string) {
  const parsed = parseSeq(text); assert.deepEqual(parsed.errors, []);
  sequences.set(this, parsed.doc);
  this.kinds = { ...this.kinds, sequence }; this.definitions = { ...sequenceBlueprints };
  this.editor = openEditor(seq.toCanvas(parsed.doc, 'canvas'));
});
Given('these classes as a canvas:', function (this: CoreWorld, text: string) {
  const parsed = parseCls(text); assert.deepEqual(parsed.errors, []);
  // as the app would have it: some placed, one not yet
  const doc: ClassDoc = { ...parsed.doc, pos: Object.fromEntries(parsed.doc.classes.filter(c => c.name !== 'UploadItem').map((c, i) => [c.name, { x: i * 220, y: 0 }])) };
  doc.pos.Card = { x: 0, y: 0 };
  classDocs.set(this, doc);
  this.kinds = { ...this.kinds, class: classes }; this.definitions = { ...classBlueprints };
  this.editor = openEditor(cls.toCanvas(doc, 'canvas'));
});

const steps = (w: CoreWorld) => w.editor.current.shapes.filter(s => s.definition === 'message' || s.definition === 'row-note');
const said = (s: Shape) => s.label ?? String(s.properties?.text ?? '');
const step = (w: CoreWorld, text: string) => { const s = steps(w).find(s => said(s) === text); assert.ok(s, `no step "${text}"`); return s; };
const blockCalled = (w: CoreWorld, kind: string, guard: string) => { const b = w.editor.current.shapes.find(s => s.definition === 'block' && s.properties?.kind === kind && s.properties?.guard === guard); assert.ok(b, `no ${kind} block "${guard}"`); return b; };
const parentOf = (w: CoreWorld, s: Shape) => s.parent ? shapeById(w.editor.current, s.parent) : undefined;

Then('the canvas breaks no rule of its kind', function (this: CoreWorld) { assert.deepEqual(brokenRules(this.editor.current, this.catalogue), []); });
Then('made a diagram again it is the same sequence', function (this: CoreWorld) { assert.deepEqual(plain(seq.toDoc(this.editor.current)), plain(endsNamed(sequences.get(this)!))); });
Then('made a diagram again they are the same classes', function (this: CoreWorld) { assert.deepEqual(plain(cls.toDoc(this.editor.current)), plain(classDocs.get(this)!)); });
Then('the steps in order are {string}', function (this: CoreWorld, list: string) { assert.equal(steps(this).map(said).join(', '), list); });
Then('{string} is inside the {string} block {string}', function (this: CoreWorld, text: string, kind: string, guard: string) { assert.equal(step(this, text).parent, blockCalled(this, kind, guard).id); });
Then('{string} is inside no block', function (this: CoreWorld, text: string) { assert.equal(step(this, text).parent, undefined); });
Then('{string} is inside a branch of the {string} block {string}', function (this: CoreWorld, text: string, kind: string, guard: string) {
  const branch = parentOf(this, step(this, text)); assert.equal(branch?.definition, 'branch'); assert.equal(branch!.parent, blockCalled(this, kind, guard).id);
});
Then('the {string} block {string} is inside a branch of the {string} block {string}', function (this: CoreWorld, kind: string, guard: string, outerKind: string, outerGuard: string) {
  const branch = parentOf(this, blockCalled(this, kind, guard)); assert.equal(branch?.definition, 'branch'); assert.equal(branch!.parent, blockCalled(this, outerKind, outerGuard).id);
});
Then('{string} runs from {string} to {string}', function (this: CoreWorld, text: string, from: string, to: string) {
  const l = step(this, text) as ConnectorShape; assert.ok(isLine(l)); assert.deepEqual([l.start?.shape, l.end?.shape], [from, to]);
});
Then('the {string} of the step {string} is {string}', function (this: CoreWorld, name: string, text: string, value: string) { assert.equal(step(this, text).properties?.[name], value); });

Then('the relation from {string} to {string} reads {string} at its start and {string} at its end', function (this: CoreWorld, from: string, to: string, start: string, end: string) {
  const l = this.editor.current.shapes.filter(isLine).find(l => l.start?.shape === from && l.end?.shape === to); assert.ok(l, 'no such relation');
  assert.deepEqual([l.startLabel, l.endLabel], [start, end]);
});
Then('{string} has {int} {string} and {int} {string}', function (this: CoreWorld, name: string, a: number, first: string, b: number, second: string) {
  const p = this.shape(name).properties ?? {}; assert.deepEqual([(p[first] as unknown[]).length, (p[second] as unknown[]).length], [a, b]);
});
Then('made a diagram again {string} is at {int}, {int}', function (this: CoreWorld, name: string, x: number, y: number) { assert.deepEqual(cls.toDoc(this.editor.current).pos[name], { x, y }); });
Then('made a diagram again {string} has no place', function (this: CoreWorld, name: string) { assert.equal(cls.toDoc(this.editor.current).pos[name], undefined); });
Then('the kinds of canvas are {string}', function (this: CoreWorld, list: string) { assert.equal(Object.keys(kinds).join(', '), list); });

When('the classes are written again as:', function (this: CoreWorld, text: string) {
  const parsed = parseCls(text); assert.deepEqual(parsed.errors, []);
  const canvas = this.editor.current, now = cls.toDoc(canvas);
  // as the code view does: a class still there keeps the place it has
  const pos = Object.fromEntries(parsed.doc.classes.filter(c => now.pos[c.name]).map(c => [c.name, now.pos[c.name]]));
  const relations = parsed.doc.relations.map((r, i) => { const o = now.relations[i]; return o && o.from === r.from && o.to === r.to ? { ...r, id: o.id } : r; });
  this.editor = openEditor(withClasses(canvas, { ...parsed.doc, relations, pos }));
});
Given('{string} is given the colour {string}', function (this: CoreWorld, name: string, colour: string) { this.apply(setStyle(name, { fillColor: colour })); });
Then('{string} still has the colour {string}', function (this: CoreWorld, name: string, colour: string) { assert.equal(this.shape(name).style?.fillColor, colour); });
Then('made a diagram again the relations are {string}', function (this: CoreWorld, list: string) {
  assert.equal(cls.toDoc(this.editor.current).relations.map(r => `${r.from} ${r.type} ${r.to}`).join(', '), list);
});
const boxes = (w: CoreWorld) => w.editor.current.shapes.filter(s => s.definition === 'class-box');
Then('no class is without a place', function (this: CoreWorld) { assert.deepEqual(boxes(this).filter(s => s.properties?.unplaced).map(s => s.label), []); });
Then('no two classes are in the same place', function (this: CoreWorld) {
  const places = boxes(this).map(s => `${s.location.x},${s.location.y}`);
  assert.equal(new Set(places).size, places.length, places.join(' | '));
});

// ---- a step goes where a row is ----
const rowsOf = (w: CoreWorld) => seq.toDoc(w.editor.current).rows;
const rowOf = (w: CoreWorld, id: string) => rowsOf(w).findIndex(r => r.id === id);
function moveStep(w: CoreWorld, id: string, row: number) {
  const canvas = w.editor.current;
  w.editor = changeAll(w.editor, moveTo(canvas, id, rowPlace(canvas, row, movesWith(canvas, id))), w.catalogue);
}
When('I move the step {string} to before the step {string}', function (this: CoreWorld, text: string, before: string) { moveStep(this, step(this, text).id, rowOf(this, step(this, before).id)); });
When('I move the step {string} to the end of the {string} block {string}', function (this: CoreWorld, text: string, kind: string, guard: string) { moveStep(this, step(this, text).id, rowOf(this, seq.endOf(blockCalled(this, kind, guard).id))); });
When('I move the step {string} to the end of the first part of the {string} block {string}', function (this: CoreWorld, text: string, kind: string, guard: string) {
  const block = blockCalled(this, kind, guard), branch = this.editor.current.shapes.find(s => s.definition === 'branch' && s.parent === block.id);
  moveStep(this, step(this, text).id, rowOf(this, branch!.id));
});
When('I move the step {string} to the end of the sequence', function (this: CoreWorld, text: string) { moveStep(this, step(this, text).id, rowsOf(this).length); });
When('I move the {string} block {string} to before the step {string}', function (this: CoreWorld, kind: string, guard: string, before: string) { moveStep(this, blockCalled(this, kind, guard).id, rowOf(this, step(this, before).id)); });
When('I move the {string} block {string} to the end of the sequence', function (this: CoreWorld, kind: string, guard: string) { moveStep(this, blockCalled(this, kind, guard).id, rowsOf(this).length); });
function addMessage(w: CoreWorld, label: string, row: number) {
  const canvas = w.editor.current, to = rowPlace(canvas, row);
  w.editor = changeAll(w.editor, [putIn([seq.stepShape({ t: 'msg', id: label, from: 'a', to: 'b', label, style: 'sync' }, to.parent)], to)], w.catalogue);
}
When('I add the message {string} as row {int}', function (this: CoreWorld, label: string, row: number) { addMessage(this, label, row); });
When('I add the message {string} at the end of the {string} block {string}', function (this: CoreWorld, label: string, kind: string, guard: string) { addMessage(this, label, rowOf(this, seq.endOf(blockCalled(this, kind, guard).id))); });
When('I move the lifeline {string} to be the first', function (this: CoreWorld, id: string) { const canvas = this.editor.current; this.editor = changeAll(this.editor, moveTo(canvas, id, lifelinePlace(canvas, 0, id)), this.catalogue); });
Then('the lifelines in order are {string}', function (this: CoreWorld, list: string) { assert.equal(this.editor.current.shapes.filter(s => s.definition === 'participant').map(s => s.id).join(', '), list); });
