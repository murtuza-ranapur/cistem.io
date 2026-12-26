/** Steps for the drawing tools an assistant uses (src/server/canvasTools.ts), and their join to the server. */
import { Given, Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import '../../src/server/index';
import { Refused } from '../../src/core/edits';
import { storedBox } from '../../src/core/box';
import { emptyCanvas, isLine, type Box, type Canvas, type Shape } from '../../src/core/model';
import { change, draw, drawingKit, erase, summaryOf, type DrawingKit } from '../../src/server/canvasTools';
import type { AppCode } from '../../src/server/index';
import type { CoreWorld } from './world';

/** What these scenarios keep: the canvas the assistant draws on, its last answer, and why it was last refused. */
interface Drawn { canvas: Canvas; answer: Record<string, unknown>; refusal: string | null; kit?: DrawingKit; stored?: Record<string, unknown> }
const drawings = new WeakMap<CoreWorld, Drawn>();
const drawingOf = (world: CoreWorld): Drawn => drawings.get(world)!;

const serverCode = (): AppCode => (globalThis as unknown as { cistem: AppCode }).cistem;

/** Runs a tool that may be refused: the canvas changes only when it is not. */
function attempt(world: CoreWorld, tool: (canvas: Canvas) => { canvas: Canvas } & Record<string, unknown>): void {
  const drawing = drawingOf(world);
  drawing.refusal = null;
  try {
    const { canvas, ...answer } = tool(drawing.canvas);
    drawing.canvas = canvas;
    drawing.answer = answer;
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    drawing.refusal = error.message;
  }
}

function mustWork(world: CoreWorld): void {
  assert.equal(drawingOf(world).refusal, null, 'the request was refused');
}

function shape(world: CoreWorld, id: string): Shape {
  const found = drawingOf(world).canvas.shapes.find(candidate => candidate.id === id);
  assert.ok(found, `there is a shape "${id}"`);
  return found;
}

function boxes(world: CoreWorld): Box[] {
  return drawingOf(world).canvas.shapes.filter(candidate => !isLine(candidate)).map(storedBox);
}

function touch(a: Box, b: Box): boolean {
  const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  return !apart;
}

Given('a free-form canvas for an assistant', function (this: CoreWorld) {
  drawings.set(this, { canvas: emptyCanvas('canvas'), answer: {}, refusal: null });
});

Given('the assistant has drawn a {string} {string} at {int}, {int}', function (this: CoreWorld, type: string, id: string, x: number, y: number) {
  attempt(this, canvas => draw(canvas, { shapes: [{ id, type, label: id, x, y }] }));
  mustWork(this);
});
Given('the assistant has drawn a {string} {string} at {int}, {int} inside {string}', function (this: CoreWorld, type: string, id: string, x: number, y: number, inside: string) {
  attempt(this, canvas => draw(canvas, { shapes: [{ id, type, label: id, x, y, inside }] }));
  mustWork(this);
});
Given('the assistant has drawn a line {string} from {string} to {string}', function (this: CoreWorld, id: string, from: string, to: string) {
  attempt(this, canvas => draw(canvas, { lines: [{ id, from, to, label: id }] }));
  mustWork(this);
});

When('the assistant asks what it can draw', function (this: CoreWorld) {
  drawingOf(this).kit = drawingKit(drawingOf(this).canvas);
});
When('the assistant draws:', function (this: CoreWorld, request: string) {
  attempt(this, canvas => draw(canvas, JSON.parse(request)));
});
When('the assistant draws {int} rectangles with no place', function (this: CoreWorld, count: number) {
  const shapes = Array.from({ length: count }, () => ({ type: 'rectangle' }));
  attempt(this, canvas => draw(canvas, { shapes }));
  mustWork(this);
});
When('the assistant changes:', function (this: CoreWorld, request: string) {
  attempt(this, canvas => change(canvas, JSON.parse(request)));
});
When('the assistant removes {string}', function (this: CoreWorld, id: string) {
  attempt(this, canvas => erase(canvas, { ids: [id] }));
});
When('the assistant removes {string} with what is inside it', function (this: CoreWorld, id: string) {
  attempt(this, canvas => erase(canvas, { ids: [id], withContents: true }));
});

Then('it is offered the shapes {string}', function (this: CoreWorld, list: string) {
  assert.equal(drawingOf(this).kit!.shapes.map(type => type.type).join(', '), list);
});
Then('it is told a {string} is {int} wide and {int} high', function (this: CoreWorld, type: string, width: number, height: number) {
  const found = drawingOf(this).kit!.shapes.find(candidate => candidate.type === type)!;
  assert.deepEqual([found.width, found.height], [width, height]);
});
Then('it is told a {string} holds other shapes', function (this: CoreWorld, type: string) {
  assert.equal(drawingOf(this).kit!.shapes.find(candidate => candidate.type === type)!.holdsOtherShapes, true);
});
Then('it is told the style {string} takes a colour', function (this: CoreWorld, name: string) {
  const style = drawingOf(this).kit!.styles.find(candidate => candidate.name === name);
  assert.ok(style, `the style ${name} is offered`);
  assert.match(style.values, /colour/);
});

Then('the canvas shows a {string} called {string} at {int}, {int}', function (this: CoreWorld, type: string, label: string, x: number, y: number) {
  mustWork(this);
  const found = summaryOf(drawingOf(this).canvas).shapes.find(candidate => candidate.label === label);
  assert.ok(found, `a shape called ${label}`);
  assert.deepEqual([found.type, found.x, found.y], [type, x, y]);
});
Then('the canvas shows a {string} called {string}', function (this: CoreWorld, type: string, label: string) {
  mustWork(this);
  const found = summaryOf(drawingOf(this).canvas).shapes.find(candidate => candidate.label === label);
  assert.equal(found?.type, type);
});
Then('{string} is {int} wide and {int} high on the canvas', function (this: CoreWorld, id: string, width: number, height: number) {
  mustWork(this);
  assert.deepEqual(shape(this, id).size, { width, height });
});
Then('the canvas shows {int} shape(s) and {int} line(s)', function (this: CoreWorld, shapes: number, lines: number) {
  const summary = summaryOf(drawingOf(this).canvas);
  assert.deepEqual([summary.shapes.length, summary.lines.length], [shapes, lines]);
});
Then('a line called {string} runs from {string} to {string}', function (this: CoreWorld, label: string, from: string, to: string) {
  mustWork(this);
  const line = summaryOf(drawingOf(this).canvas).lines.find(candidate => candidate.label === label);
  assert.deepEqual([line?.from, line?.to], [from, to]);
});
Then('the line {string} starts on {string} and ends on no shape', function (this: CoreWorld, id: string, from: string) {
  const line = summaryOf(drawingOf(this).canvas).lines.find(candidate => candidate.id === id);
  assert.deepEqual([line?.from, line?.to], [from, undefined]);
});
Then('the answer names {int} new shape(s)', function (this: CoreWorld, count: number) {
  mustWork(this);
  const ids = drawingOf(this).answer.shapeIds as string[];
  assert.equal(ids.length, count);
  for (const id of ids) shape(this, id);
});
Then('the shape {string} is in the frame {string}', function (this: CoreWorld, id: string, parent: string) {
  mustWork(this);
  assert.equal(shape(this, id).parent, parent);
});
Then('the shape {string} is in no frame', function (this: CoreWorld, id: string) {
  mustWork(this);
  assert.equal(shape(this, id).parent, undefined);
});

Then('no two shapes on the canvas touch', function (this: CoreWorld) {
  const all = boxes(this);
  for (const [index, box] of all.entries()) {
    for (const other of all.slice(index + 1)) assert.ok(!touch(box, other), `${JSON.stringify(box)} touches ${JSON.stringify(other)}`);
  }
});
Then('{string}, {string} and {string} are in one row', function (this: CoreWorld, a: string, b: string, c: string) {
  const tops = [a, b, c].map(id => shape(this, id).location.y);
  assert.equal(new Set(tops).size, 1);
});
Then('{string} is below {string}', function (this: CoreWorld, lower: string, upper: string) {
  const above = storedBox(shape(this, upper));
  assert.ok(shape(this, lower).location.y >= above.y + above.height);
});
Then('{string} and {string} do not touch', function (this: CoreWorld, a: string, b: string) {
  assert.ok(!touch(storedBox(shape(this, a)), storedBox(shape(this, b))));
});
Then('the shapes are in more than {int} row', function (this: CoreWorld, rows: number) {
  assert.ok(new Set(boxes(this).map(box => box.y)).size > rows);
});

Then(/^it is refused because "(.*)"$/, function (this: CoreWorld, why: string) {
  const refusal = drawingOf(this).refusal;
  assert.ok(refusal, 'the request was refused');
  assert.ok(refusal.includes(why), `"${refusal}" says "${why}"`);
});

// ---------- the other kinds of canvas ----------

/** A small diagram of each kind, in that kind's own terms, and the server function that makes it a canvas. */
const OWN_PARTS: Record<string, () => Canvas> = {
  system: () => {
    const file = {
      version: 4, kind: 'system', meta: { title: 't' },
      model: { nodes: [{ id: 'n1', kind: 'service', name: 'api' }, { id: 'n2', kind: 'db', name: 'orders' }], edges: [{ id: 'e1', from: 'n1', to: 'n2' }], containers: [], links: [] },
      layout: { positions: { n1: { x: 0, y: 0 }, n2: { x: 320, y: 0 } }, frames: {} },
    };
    return JSON.parse(serverCode().storeSystem(JSON.stringify(file), 'null')).model;
  },
  sequence: () => {
    const sequence = { participants: [{ id: 'web', name: 'web' }, { id: 'api', name: 'api' }], rows: [{ t: 'msg', id: 'r1', from: 'web', to: 'api', label: 'call', style: 'sync' }] };
    return JSON.parse(serverCode().sequenceCanvas(JSON.stringify(sequence), 'null'));
  },
  class: () => {
    const member = { fields: [], methods: [] };
    const classes = { classes: [{ name: 'Order', kind: 'class', ...member }, { name: 'Item', kind: 'class', ...member }], relations: [{ id: 'r1', from: 'Order', to: 'Item', type: 'assoc' }] };
    return JSON.parse(serverCode().classCanvas(JSON.stringify(classes), 'null'));
  },
};

/** The diagram a canvas holds, in its kind's own terms: what its own tools read. */
function ownParts(kind: string, canvas: Canvas): unknown {
  const model = JSON.stringify(canvas);
  if (kind === 'sequence') return JSON.parse(serverCode().sequenceOf(model));
  if (kind === 'class') return JSON.parse(serverCode().classesOf(model));
  const read = JSON.parse(serverCode().read(JSON.stringify({ version: 4, kind: 'system', meta: {}, model: canvas, layout: {} })));
  return read.model;
}

/** The shape that stands for one of the kind's own parts: by its id, or (a class) by its name. */
function partShape(world: CoreWorld, part: string): Shape {
  const shapes = drawingOf(world).canvas.shapes;
  const found = shapes.find(candidate => candidate.id === part) ?? shapes.find(candidate => candidate.label === part);
  assert.ok(found, `the part ${part} is on the canvas`);
  return found;
}

const ownBefore = new WeakMap<CoreWorld, unknown>();

Given('a {word} canvas for an assistant, with its own parts', function (this: CoreWorld, kind: string) {
  const canvas = OWN_PARTS[kind]();
  drawings.set(this, { canvas, answer: {}, refusal: null });
  ownBefore.set(this, ownParts(kind, canvas));
});
Then('it is offered the lines {string}', function (this: CoreWorld, list: string) {
  assert.equal(drawingOf(this).kit!.lines.join(', '), list);
});
Then('the {word} diagram\'s own parts are as they were', function (this: CoreWorld, kind: string) {
  mustWork(this);
  assert.deepEqual(ownParts(kind, drawingOf(this).canvas), ownBefore.get(this));
});
When('the assistant styles its part {string} with {string} {string}', function (this: CoreWorld, part: string, name: string, value: string) {
  const id = partShape(this, part).id;
  attempt(this, canvas => change(canvas, { shapes: [{ id, style: { [name]: value } }] }));
});
Then('{string} has the style {string} set to {string}', function (this: CoreWorld, part: string, name: string, value: string) {
  mustWork(this);
  assert.equal(String((partShape(this, part).style as Record<string, unknown> | undefined)?.[name]), value);
});
When('the assistant draws a line from its part {string} to its part {string}', function (this: CoreWorld, from: string, to: string) {
  attempt(this, canvas => draw(canvas, { lines: [{ id: 'made', from: partShape(this, from).id, to: partShape(this, to).id }] }));
});
Then('the new line is a {string}', function (this: CoreWorld, type: string) {
  mustWork(this);
  assert.equal(shape(this, 'made').definition, type);
});
When('the assistant removes its part {string}', function (this: CoreWorld, part: string) {
  const id = partShape(this, part).id;
  attempt(this, canvas => erase(canvas, { ids: [id] }));
  mustWork(this);
});

// ---------- through the server's code, as JSON ----------

When('the canvas is stored and a tool is run on what was stored', function (this: CoreWorld) {
  const drawing = drawingOf(this);
  const first = JSON.parse(serverCode().canvas('draw', 'null', JSON.stringify({ shapes: summaryOf(drawing.canvas).shapes })));
  const second = JSON.parse(serverCode().canvas('read', JSON.stringify(first.model), '{}'));
  drawing.stored = second.model;
  drawing.answer = second.answer;
  drawing.canvas = { ...drawing.canvas, shapes: second.model.shapes };
});
Given('a stored free-form model with a sticky note beside its shapes', function (this: CoreWorld) {
  const made = JSON.parse(serverCode().canvas('draw', 'null', JSON.stringify({ shapes: [{ id: 'a', type: 'rectangle' }] })));
  drawingOf(this).stored = { ...made.model, notes: [{ id: 'n1', text: 'remember' }] };
});
When('a drawing tool is run on it through the server\'s code', function (this: CoreWorld) {
  const drawing = drawingOf(this);
  const after = JSON.parse(serverCode().canvas('draw', JSON.stringify(drawing.stored), JSON.stringify({ shapes: [{ id: 'b', type: 'ellipse' }] })));
  drawing.stored = after.model;
});
Then('the stored model still has its sticky note', function (this: CoreWorld) {
  const stored = drawingOf(this).stored as { notes: unknown; shapes: unknown[] };
  assert.deepEqual(stored.notes, [{ id: 'n1', text: 'remember' }]);
  assert.equal(stored.shapes.length, 2);
});
