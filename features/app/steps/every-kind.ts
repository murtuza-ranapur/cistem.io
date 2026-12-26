/**
 * Steps for what every shape on every canvas can do (features/app/every-kind.feature). They find a shape by its
 * id on the canvas (`data-shape`), whatever kind drew it, and judge by what is saved and where things are drawn.
 */
import { Given, Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { toCanvas as systemCanvas } from '../../../src/kinds/system/convert';
import { toCanvas as sequenceCanvas } from '../../../src/kinds/sequence/convert';
import { makeNode } from '../../../src/domain/model';
import type { AppWorld } from './app';

const ID: Record<string, string> = { Alpha: 'a', Beta: 'b', Note: 't' };
const text = { id: 't', definition: 'text', location: { x: 0, y: 320 }, size: { width: 0, height: 0 }, label: 'Note' };
const boxed = (definition: string, more: object = {}) => [
  { id: 'a', definition, location: { x: 0, y: 0 }, size: { width: 160, height: 80 }, label: 'Alpha', ...more },
  { id: 'b', definition, location: { x: 320, y: 0 }, size: { width: 160, height: 80 }, label: 'Beta', ...more },
];
const canvas = (kind: string, shapes: object[]) => ({ formatVersion: 4, kind, id: 'c', shapes });

/** A canvas of each kind holding the same three things: two of the kind's own shapes, and a plain text. */
const CANVAS: Record<string, () => any> = {
  freeform: () => canvas('freeform', [...boxed('rectangle'), text]),
  class: () => canvas('class', [...boxed('class-box', { size: { width: 0, height: 0 }, properties: { kind: 'class', fields: [], methods: [] } }), text]),
  system: () => {
    const a = { ...makeNode('service', 0, 0, { name: 'Alpha' }), id: 'a' }, b = { ...makeNode('service', 320, 0, { name: 'Beta' }), id: 'b' };
    const made = systemCanvas({ nodes: [a, b], edges: [], containers: [], links: [], frames: {}, detail: {} } as any, 'c');
    return { ...made, shapes: [...made.shapes, text] };
  },
  sequence: () => {
    const made = sequenceCanvas({ participants: [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }], rows: [{ id: 'r1', t: 'msg', from: 'a', to: 'b', text: 'call', style: 'sync' }] } as any, 'c');
    return { ...made, shapes: [...made.shapes, { ...text, location: { x: 0, y: 420 } }] };
  },
};

/** The same canvases with a line of the kind's own from Alpha to Beta (in a sequence there is one already: the message). */
const line = (definition: string, more: object = {}) => ({ id: 'l', definition, location: { x: 0, y: 0 }, size: { width: 0, height: 0 }, start: { shape: 'a' }, end: { shape: 'b' }, bends: [], ...more });
const JOINED: Record<string, () => any> = {
  freeform: () => { const c = CANVAS.freeform(); return { ...c, shapes: [...c.shapes, line('arrow')] }; },
  class: () => { const c = CANVAS.class(); return { ...c, shapes: [...c.shapes, line('relation', { properties: { type: 'assoc' } })] }; },
  system: () => {
    const a = { ...makeNode('service', 0, 0, { name: 'Alpha' }), id: 'a' }, b = { ...makeNode('service', 320, 0, { name: 'Beta' }), id: 'b' };
    const made = systemCanvas({ nodes: [a, b], edges: [{ id: 'l', from: 'a', to: 'b', calls: 1 }], containers: [], links: [], frames: {}, detail: {} } as any, 'c');
    return { ...made, shapes: [...made.shapes, text] };
  },
  sequence: () => CANVAS.sequence(),
};
/** The definition of the line each kind joins its own shapes with. */
const LINE: Record<string, string> = { freeform: 'arrow', class: 'relation', system: 'call', sequence: 'message' };

const el = (w: AppWorld, label: string) => w.page.locator(`[data-shape="${ID[label]}"]`).first();
async function boxOf(w: AppWorld, label: string) { const b = await el(w, label).boundingBox(); assert.ok(b, `"${label}" is not on the canvas as a shape`); return b; }
const middle = async (w: AppWorld, label: string) => { const b = await boxOf(w, label); return { x: b.x + b.width / 2, y: b.y + Math.min(b.height / 2, 24) }; };
const shapes = async (w: AppWorld): Promise<any[]> => (await w.stored()).model.shapes;
const byLabel = async (w: AppWorld, label: string) => (await shapes(w)).find(s => s.label === label);
async function drag(w: AppWorld, from: { x: number; y: number }, to: { x: number; y: number }) {
  await w.page.mouse.move(from.x, from.y); await w.page.mouse.down();
  await w.page.mouse.move(from.x + 5, from.y + 5); await w.page.mouse.move(to.x, to.y, { steps: 12 });
  await w.page.mouse.up(); await w.settle();
}

Given('a {word} canvas with the shapes {string} and {string} and the text {string}', async function (this: AppWorld, kind: string, _a: string, _b: string, _t: string) {
  await this.page.goto(this.base + '/app'); await this.page.waitForSelector('#app');
  const file = { version: 4, kind, meta: { title: 'Every kind' }, layout: {}, model: CANVAS[kind]() };
  await this.openIo(); await this.page.fill('#json', JSON.stringify(file)); await this.page.click('#loadJson');
  await this.page.waitForSelector('#ffSvg');
  await this.fit(); await this.settle();
  this.widths = {};
});

When('I click the shape {string} on the canvas', async function (this: AppWorld, label: string) { const m = await middle(this, label); await this.page.mouse.click(m.x, m.y); await this.settle(); });
When('I shift-click the shape {string} on the canvas', async function (this: AppWorld, label: string) {
  const m = await middle(this, label); await this.page.keyboard.down('Shift'); await this.page.mouse.click(m.x, m.y); await this.page.keyboard.up('Shift'); await this.settle();
});
When('I drag the shape {string} on the canvas by {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number) {
  const b = await boxOf(this, label), m = await middle(this, label); this.was = { x: b.x, y: b.y };
  await drag(this, m, { x: m.x + dx, y: m.y + dy });
});
async function open(w: AppWorld, kind: string, model: any) {
  await w.page.goto(w.base + '/app'); await w.page.waitForSelector('#app');
  const file = { version: 4, kind, meta: { title: 'Every kind' }, layout: {}, model };
  await w.openIo(); await w.page.fill('#json', JSON.stringify(file)); await w.page.click('#loadJson');
  await w.page.waitForSelector('#ffSvg');
  await w.fit(); await w.settle();
  w.widths = {};
}
Given('a {word} canvas where {string} and {string} are joined by a line', async function (this: AppWorld, kind: string, _a: string, _b: string) { await open(this, kind, JOINED[kind]()); });

/** ⌘C then ⌘V, as the browser's own copy and paste events (a test browser has no clipboard to ask). */
When('I copy and paste', async function (this: AppWorld) {
  await this.page.mouse.move(2, 2);   // off the canvas: the copies land beside the originals
  const text = await this.page.evaluate(() => {
    const out = new DataTransfer();
    document.dispatchEvent(new ClipboardEvent('copy', { clipboardData: out, bubbles: true, cancelable: true }));
    const text = out.getData('text/plain'), back = new DataTransfer();
    back.setData('text/plain', text);
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: back, bubbles: true, cancelable: true }));
    return text;
  });
  assert.ok(text.includes('cistem/shapes'), 'what is copied is the shapes, in the same form on every canvas: ' + text.slice(0, 120));
  await this.settle();
});
Then('one undo takes the copy away', async function (this: AppWorld) {
  const before = (await shapes(this)).length;
  await this.page.keyboard.press('ControlOrMeta+z'); await this.settle();
  assert.ok((await shapes(this)).length < before, 'the paste is one step');
  assert.deepEqual((await shapes(this)).map(s => s.id).sort(), this.idsBefore, 'the canvas has what it had');
});
When('I note what is on the canvas', async function (this: AppWorld) { this.idsBefore = (await shapes(this)).map(s => s.id).sort(); });
Then('the saved {word} canvas has a second line, joining the copies', async function (this: AppWorld, kind: string) {
  const all = await shapes(this), lines = all.filter(s => s.definition === LINE[kind]);
  assert.equal(lines.length, 2, `two ${LINE[kind]} lines (${all.map(s => s.definition + ':' + s.id).join(', ')})`);
  const copy = lines.find(l => l.id !== (kind === 'sequence' ? 'r1' : 'l'));
  assert.ok(copy.start?.shape && copy.end?.shape, 'attached at both ends');
  assert.ok(!['a', 'b'].includes(copy.start.shape) && !['a', 'b'].includes(copy.end.shape), `joins the copies, not the originals (${copy.start.shape} → ${copy.end.shape})`);
  assert.notEqual(copy.start.shape, copy.end.shape);
});

/** How many lines of the kind's own run from Alpha to Beta, as saved. */
const joins = async (w: AppWorld, kind: string, from: string, to: string) =>
  (await shapes(w)).filter(s => s.definition === LINE[kind] && s.start?.shape === ID[from] && s.end?.shape === ID[to]).length;
When('I drag from the dot on the {word} of {string} to the shape {string}', async function (this: AppWorld, side: string, from: string, to: string) {
  const kind = (await this.stored()).kind;
  this.joinsBefore = await joins(this, kind, from, to);
  const dot = this.page.locator(`[data-port="${ID[from]}:${side}"]`);
  await dot.waitFor({ state: 'visible', timeout: 2000 });
  const d = (await dot.boundingBox())!, m = await middle(this, to);
  await this.page.mouse.move(d.x + d.width / 2, d.y + d.height / 2);
  await this.page.mouse.down();
  await this.page.mouse.move((d.x + m.x) / 2, (d.y + m.y) / 2, { steps: 4 });
  await this.page.mouse.move(m.x, m.y, { steps: 4 });
  await this.page.mouse.up();
  await this.settle();
});
const own = async (w: AppWorld, kind: string) => (await shapes(w)).filter(s => s.definition === LINE[kind]).length;
When('I drag from the dot on the {word} of {string} to empty canvas', async function (this: AppWorld, side: string, from: string) {
  this.joinsBefore = await own(this, (await this.stored()).kind);
  const dot = this.page.locator(`[data-port="${ID[from]}:${side}"]`);
  await dot.waitFor({ state: 'visible', timeout: 2000 });
  const d = (await dot.boundingBox())!, x = d.x + d.width / 2, y = d.y + d.height / 2;
  await this.page.mouse.move(x, y);
  await this.page.mouse.down();
  await this.page.mouse.move(x + 15, y + 45, { steps: 4 });
  await this.page.mouse.move(x + 30, y + 90, { steps: 4 });
  await this.page.mouse.up();
  await this.settle();
});
Then('the saved {word} canvas has no more lines of its own than before', async function (this: AppWorld, kind: string) {
  assert.equal(await own(this, kind), this.joinsBefore);
});
When('I tap the shape {string} on the canvas', async function (this: AppWorld, label: string) { const m = await middle(this, label); await this.page.touchscreen.tap(m.x, m.y); await this.settle(); });
When('I drag my finger from beside the dot on the {word} of {string} to the shape {string}', async function (this: AppWorld, side: string, from: string, to: string) {
  this.joinsBefore = await joins(this, (await this.stored()).kind, from, to);
  const dot = this.page.locator(`[data-port="${ID[from]}:${side}"]`);
  await dot.waitFor({ state: 'visible', timeout: 2000 });
  const d = (await dot.boundingBox())!, m = await middle(this, to);
  // a finger does not land on the middle of a dot: a little off it, on the side away from the shape's resize handle
  const start = { x: d.x + d.width / 2 + 6, y: d.y + d.height / 2 + 5 };
  const cdp = await this.page.context().newCDPSession(this.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, ...start }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 0, x: start.x + (m.x - start.x) * i / 10, y: start.y + (m.y - start.y) * i / 10 }] }); await this.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach(); await this.settle();
});
Then('the saved {word} canvas has one more line of its own, from {string} to {string}', async function (this: AppWorld, kind: string, from: string, to: string) {
  assert.equal(await joins(this, kind, from, to), this.joinsBefore + 1, `one more ${LINE[kind]} from ${from} to ${to}`);
});

/** Where the name of a shape is drawn: the element inside it whose text is exactly that name. */
const nameBox = (w: AppWorld, label: string) => w.page.evaluate(([id, text]) => {
  const all = [...document.querySelectorAll(`[data-shape="${id}"] text, [data-shape="${id}"] tspan`)].filter(e => e.textContent?.trim() === text);
  const r = all[all.length - 1]?.getBoundingClientRect();
  return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
}, [ID[label], label]);
When('I double-click the name of {string} on the canvas', async function (this: AppWorld, label: string) {
  const r = await nameBox(this, label); assert.ok(r, `the name ${label} is drawn`);
  this.nameAt = r; this.drawnLabel = label; this.drawn = await drawnName(this, label);
  await this.page.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2); await this.settle();
});
Then('the text box is on the name of {string}', async function (this: AppWorld, _label: string) {
  const box = await this.page.locator('#ffEdit').boundingBox({ timeout: 1500 }).catch(() => null);
  assert.ok(box, 'the canvas screen\'s text box is open');
  const n = this.nameAt!, cx = n.x + n.width / 2, cy = n.y + n.height / 2;
  assert.ok(cx >= box.x && cx <= box.x + box.width && cy >= box.y && cy <= box.y + box.height,
    `the box (${Math.round(box.x)}, ${Math.round(box.y)}, ${Math.round(box.width)} by ${Math.round(box.height)}) covers the middle of the name (${Math.round(cx)}, ${Math.round(cy)})`);
  assert.ok(Math.abs(box.y + box.height / 2 - cy) <= 6, `the box is on the name's line: ${Math.round(box.y + box.height / 2 - cy)} px off`);
});
/** The drawn name's letters: their box (without any edge round them) and how they are set, read before typing. */
type Drawn = NonNullable<AppWorld['drawn']>;
const drawnName = async (w: AppWorld, label: string): Promise<Drawn | null> => w.page.evaluate(([id, text]) => {
  const all = [...document.querySelectorAll<SVGTextElement>(`[data-shape="${id}"] text, text[data-shape="${id}"]`)].filter(e => e.textContent?.trim() === text);
  const t = all[all.length - 1]; if (!t) return null;
  const b = t.getBBox(), m = t.getScreenCTM()!, cs = getComputedStyle(t);
  return { box: { x: m.e + b.x * m.a, y: m.f + b.y * m.d, width: b.width * m.a, height: b.height * m.d }, size: parseFloat(cs.fontSize) * m.a, weight: cs.fontWeight, family: cs.fontFamily, color: cs.fill, spacing: (parseFloat(cs.letterSpacing) || 0) * m.a, anchor: cs.getPropertyValue('text-anchor') || 'start' };
}, [ID[label], label] as const);
const typed = async (w: AppWorld) => w.page.locator('#ffEdit').evaluate((e: HTMLInputElement) => {
  const r = e.getBoundingClientRect(), cs = getComputedStyle(e), scale = cs.transform === 'none' ? 1 : new DOMMatrix(cs.transform).a;
  // the letters as typed: measured in the box's own type
  const span = document.body.appendChild(document.createElement('span'));
  Object.assign(span.style, { position: 'fixed', left: '-9999px', whiteSpace: 'pre', font: cs.font, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform });
  span.textContent = e.value; const letters = span.getBoundingClientRect().width * scale; span.remove();
  return { box: { x: r.x, y: r.y, width: r.width, height: r.height }, letters, size: parseFloat(cs.fontSize) * scale, weight: cs.fontWeight, family: cs.fontFamily, color: cs.color, spacing: (parseFloat(cs.letterSpacing) || 0) * scale, align: cs.textAlign,
    border: cs.borderTopWidth + cs.borderLeftWidth, outline: cs.outlineStyle, shadow: cs.boxShadow, background: cs.backgroundColor, padding: cs.paddingLeft + cs.paddingTop, selected: [e.selectionStart, e.selectionEnd], length: e.value.length };
});
const sameColour = async (w: AppWorld, a: string, b: string) => w.page.evaluate(([a, b]) => {
  const px = (c: string) => { const x = document.createElement('canvas').getContext('2d')!; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].join(); };
  return px(a) === px(b);
}, [a, b] as const);
Then('the text box has no edges of its own', async function (this: AppWorld) {
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit');
  const t = await typed(this);
  assert.equal(t.border, '0px0px', 'no border'); assert.equal(t.padding, '0px0px', 'no padding');
  assert.equal(t.outline, 'none', 'no outline'); assert.equal(t.shadow, 'none', 'no shadow');
  assert.ok(/rgba\(0, 0, 0, 0\)|transparent/.test(t.background), `no background of its own (${t.background})`);
});
Then("the text box's letters are the drawn name's: the same typeface, size, weight and colour", async function (this: AppWorld) {
  // the name as it is laid out now (hidden, under the box): selecting a shape can move the view a little,
  // so both are read once the view has come to rest
  await this.steadyView();
  const t = await typed(this), d = (await drawnName(this, this.drawnLabel))!;
  assert.equal(t.family, d.family); assert.equal(t.weight, d.weight);
  assert.ok(Math.abs(t.size - d.size) < 0.05, `size ${t.size} for ${d.size}`);
  assert.ok(Math.abs(t.spacing - d.spacing) < 0.05, `letter spacing ${t.spacing} for ${d.spacing}`);
  assert.ok(await sameColour(this, t.color, d.color), `colour ${t.color} for ${d.color}`);
});
/** The letters in the box against the letters as drawn: the same edges, to within a pixel. */
Then("the text box's letters sit where the drawn name's did", async function (this: AppWorld) {
  await this.steadyView();
  const t = await typed(this), d = (await drawnName(this, this.drawnLabel))!.box;
  const left = t.align === 'center' ? t.box.x + (t.box.width - t.letters) / 2 : t.align === 'right' ? t.box.x + t.box.width - t.letters : t.box.x;
  assert.ok(Math.abs(left - d.x) <= 1, `the letters start ${(left - d.x).toFixed(2)} px from where they were drawn`);
  assert.ok(Math.abs(t.letters - d.width) <= 1, `the letters are ${(t.letters - d.width).toFixed(2)} px wider than drawn`);
  assert.ok(Math.abs(t.box.y + t.box.height / 2 - (d.y + d.height / 2)) <= 1, `the line is ${(t.box.y + t.box.height / 2 - (d.y + d.height / 2)).toFixed(2)} px lower than drawn`);
});
Then('the drawn name is hidden while it is typed', async function (this: AppWorld) {
  assert.equal(await this.page.locator('[data-typing]').evaluate(e => getComputedStyle(e instanceof SVGTextElement ? e : e.querySelector('text')!).visibility), 'hidden');
});
Then('all of the name is selected, so typing replaces it', async function (this: AppWorld) {
  const t = await typed(this); assert.deepEqual(t.selected, [0, t.length]);
});
When('I press Escape in the text box', async function (this: AppWorld) { await this.page.keyboard.press('Escape'); await this.settle(); });
Then('the name {string} is drawn again', async function (this: AppWorld, label: string) {
  assert.equal(await this.page.locator('#ffEdit').count(), 0); assert.equal(await this.page.locator('[data-typing]').count(), 0);
  const d = await drawnName(this, label); assert.ok(d, 'it is drawn');
  assert.ok(Math.abs(d.box.x - this.drawn!.box.x) <= 1 && Math.abs(d.box.y - this.drawn!.box.y) <= 1, 'where it was');
});
When('I type {string} in the text box', async function (this: AppWorld, text: string) {
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); await this.page.keyboard.type(text);
});
Then('the text box is as wide as its letters', async function (this: AppWorld) {
  const t = await typed(this); assert.ok(t.box.width >= t.letters && t.box.width - t.letters <= 4, `the box is ${t.box.width} wide for letters ${t.letters} wide`);
});
Then("the text box's middle is where the drawn name's was", async function (this: AppWorld) {
  const t = await typed(this), d = this.drawn!.box;
  assert.ok(Math.abs(t.box.x + t.box.width / 2 - (d.x + d.width / 2)) <= 1, `${(t.box.x + t.box.width / 2 - (d.x + d.width / 2)).toFixed(2)} px off`);
});
When('I type {string} in the text box and press Enter', async function (this: AppWorld, text: string) {
  await this.page.locator('#ffEdit').fill(text); await this.page.keyboard.press('Enter'); await this.settle();
});
Then('the saved canvas has a shape called {string} where {string} was', async function (this: AppWorld, name: string, was: string) {
  const all = await shapes(this);
  assert.ok(all.some(s => s.label === name), `a shape is called ${name}: ${all.map(s => s.label).filter(Boolean).join(', ')}`);
  assert.ok(!all.some(s => s.label === was), `none is still called ${was}`);
});

When('I draw a selection box round everything on the canvas', async function (this: AppWorld) {
  const all = await Promise.all(Object.keys(ID).map(l => boxOf(this, l)));
  // from empty canvas above and left of everything (a sequence's heads sit near the top: stay on the canvas)
  const svg = (await this.page.locator('#ffSvg').boundingBox())!;
  // ...and clear of the palette, which floats over the canvas's left side
  const palette = await this.page.locator('#palette').boundingBox().catch(() => null), left = Math.max(svg.x + 4, palette ? palette.x + palette.width + 6 : 0);
  const from = { x: Math.max(left, Math.min(...all.map(b => b.x)) - 24), y: Math.max(svg.y + 4, Math.min(...all.map(b => b.y)) - 24) }, to = { x: Math.max(...all.map(b => b.x + b.width)) + 24, y: Math.max(...all.map(b => b.y + b.height)) + 24 };
  await this.page.keyboard.down('Shift'); await drag(this, from, to); await this.page.keyboard.up('Shift');
});
When('I add a frame from the palette beside the shapes', async function (this: AppWorld) {
  await this.page.click('[data-fftool="frame"]'); await this.page.keyboard.press('Escape'); await this.settle();
  await this.fit();
});
When('I drag the shape {string} on the canvas into the frame', async function (this: AppWorld, label: string) {
  const frame = (await shapes(this)).find(s => s.definition === 'frame'); assert.ok(frame, 'a frame was added');
  const f = (await this.page.locator(`[data-shape="${frame.id}"] .ff-body`).boundingBox())!, b = await boxOf(this, label), m = await middle(this, label); this.was = { x: b.x, y: b.y };
  await drag(this, m, { x: f.x + f.width / 2, y: f.y + f.height / 2 + 10 });
});
When('I drag the frame by {int}, {int}', async function (this: AppWorld, dx: number, dy: number) {
  const frame = (await shapes(this)).find(s => s.definition === 'frame');
  const f = (await this.page.locator(`[data-shape="${frame.id}"] .ff-body`).boundingBox())!;
  // by its title bar: a press inside a frame is for a selection box
  await drag(this, { x: f.x + 40, y: f.y + 8 }, { x: f.x + 40 + dx, y: f.y + 8 + dy });
});
When('I double-click the shape {string} on the canvas and type {string}', async function (this: AppWorld, label: string, typed: string) {
  const m = await middle(this, label); await this.page.mouse.dblclick(m.x, m.y);
  await this.page.waitForFunction(() => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '') || (document.activeElement as HTMLElement | null)?.isContentEditable);
  await this.page.keyboard.press('ControlOrMeta+a'); await this.page.keyboard.type(typed); await this.page.keyboard.press('Enter'); await this.settle();
});
When('I add an arrow from the palette and drop its end on {string}', async function (this: AppWorld, label: string) {
  await this.page.click('[data-fftool="arrow"]'); await this.settle();
  const h = (await this.page.locator('[data-end="end"]').boundingBox())!, m = await middle(this, label);
  await drag(this, { x: h.x + h.width / 2, y: h.y + h.height / 2 }, m);
});

Then('{string} has the canvas\'s resize handles round it', async function (this: AppWorld, label: string) {
  // the one grip that shows, and the edges that drag unseen: all of them the shared canvas's
  const handles = await this.page.locator('.ff-resize [data-resize]').all();
  assert.ok(handles.length >= 2, `handles drawn by the canvas screen: ${handles.length}`);
  assert.equal(await this.page.locator('.ff-resize .ff-grip').count(), 1, 'one grip shows');
  const b = await boxOf(this, label), h = (await handles[0].boundingBox())!;
  assert.ok(h.x > b.x - 16 && h.x < b.x + b.width + 16 && h.y > b.y - 16 && h.y < b.y + b.height + 16, 'the handles are on this shape');
});
Then('{string} is drawn somewhere else', async function (this: AppWorld, label: string) {
  const b = await boxOf(this, label);
  assert.ok(Math.abs(b.x - this.was!.x) > 8 || Math.abs(b.y - this.was!.y) > 8, `moved from ${this.was!.x}, ${this.was!.y} to ${b.x}, ${b.y}`);
});
Then('one undo puts {string} back', async function (this: AppWorld, label: string) {
  await this.page.keyboard.press('ControlOrMeta+z'); await this.settle();
  const b = await boxOf(this, label);
  assert.ok(Math.abs(b.x - this.was!.x) < 2 && Math.abs(b.y - this.was!.y) < 2, `back at ${this.was!.x}, ${this.was!.y}: is at ${b.x}, ${b.y}`);
});
Then('the saved canvas has none of {string}', async function (this: AppWorld, labels: string) {
  const left = (await shapes(this)).map(s => s.label);
  for (const l of labels.split(', ')) assert.ok(!left.includes(l), `"${l}" is gone (left: ${left.join(', ')})`);
});
Then('one undo brings back {string}', async function (this: AppWorld, labels: string) {
  await this.page.keyboard.press('ControlOrMeta+z'); await this.settle();
  const now = (await shapes(this)).map(s => s.label);
  for (const l of labels.split(', ')) assert.ok(now.includes(l), `"${l}" is back (now: ${now.join(', ')})`);
});
Then('the saved canvas has one more shape like {string}', async function (this: AppWorld, label: string) {
  const all = await shapes(this), definition = all.find(s => s.id === ID[label]).definition;
  assert.equal(all.filter(s => s.definition === definition).length, 3);
});
Then('{string} and {string} are saved in one group', async function (this: AppWorld, a: string, b: string) {
  const A = await byLabel(this, a), B = await byLabel(this, b);
  assert.ok(A.groupId && A.groupId === B.groupId, `groups: ${A.groupId}, ${B.groupId}`);
});
Then('a click on {string} selects {string} with it', async function (this: AppWorld, clicked: string, other: string) {
  await this.page.keyboard.press('Escape'); await this.settle();
  const m = await middle(this, clicked); await this.page.mouse.click(m.x, m.y); await this.settle();
  // both go when the selection is deleted
  await this.page.keyboard.press('Delete'); await this.settle();
  const left = (await shapes(this)).map(s => s.label);
  assert.ok(!left.includes(clicked) && !left.includes(other), `left: ${left.join(', ')}`);
});
Then('{string} is saved inside the frame', async function (this: AppWorld, label: string) {
  const all = await shapes(this), frame = all.find(s => s.definition === 'frame');
  assert.equal(all.find(s => s.id === ID[label]).parent, frame.id);
});
Then('the saved canvas has a shape labelled {string} and none labelled {string}', async function (this: AppWorld, now: string, before: string) {
  const labels = (await shapes(this)).map(s => s.label);
  assert.ok(labels.includes(now) && !labels.includes(before), labels.join(', '));
});
When('I drag the lifeline {string} to the right of {string}', async function (this: AppWorld, moved: string, past: string) {
  const m = await middle(this, moved), b = await boxOf(this, past);
  await drag(this, m, { x: b.x + b.width + 60, y: m.y });
});
Then('the lifelines are saved in the order {string}', async function (this: AppWorld, labels: string) {
  assert.deepEqual((await shapes(this)).filter(x => x.definition === 'participant').map(x => x.label), labels.split(', '));
});
Then('one undo puts the lifelines back in the order {string}', async function (this: AppWorld, labels: string) {
  await this.page.keyboard.press('ControlOrMeta+z'); await this.settle();
  assert.deepEqual((await shapes(this)).filter(x => x.definition === 'participant').map(x => x.label), labels.split(', '));
});
Then('the arrow is saved ending at {string}', async function (this: AppWorld, label: string) {
  const arrow = (await shapes(this)).find(s => s.definition === 'arrow');
  assert.equal(arrow?.end?.shape, ID[label]);
});
