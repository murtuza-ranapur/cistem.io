/**
 * Steps that drive the real app in a browser. They need the built app served on localhost:4173
 * (bun run build, then bun scripts/serve.ts), as the other browser tests do.
 */
import { After, AfterAll, Before, BeforeAll, Given, When, Then, setDefaultTimeout, setWorldConstructor, World } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { chromium, type Browser, type Locator, type Page } from 'playwright';

const BASE = process.env.E2E_BASE ?? 'http://localhost:4173';
setDefaultTimeout(30_000);

let browser: Browser;
BeforeAll(async () => { browser = await chromium.launch(); });
AfterAll(async () => { await browser?.close(); });

export class AppWorld extends World {
  page!: Page;
  picture?: string;
  base = BASE;
  /** Where a shape was before the last drag, so "has moved by" has something to compare with. */
  was: { x: number; y: number } | null = null;
  widths: Record<string, number> = {};
  idsBefore: string[] = [];
  joinsBefore = 0;
  nameAt: { x: number; y: number; width: number; height: number } | null = null;
  drawnLabel = '';
  /** Where a card's description was drawn before it was typed. */
  describedAt: { x: number; y: number } | null = null;
  /** Where a shape was before a drag was tried on a view link's page. */
  viewedAt: { left: number; top: number; right: number; bottom: number } | null = null;
  /** The drawn name's letters and how they are set, read before it is typed. */
  drawn: { box: { x: number; y: number; width: number; height: number }; size: number; weight: string; family: string; color: string; spacing: number; anchor: string } | null = null;

  shape(label: string): Locator { return this.page.locator('[data-shape]').filter({ has: this.page.getByText(label, { exact: true }) }); }
  async box(label: string) { const b = await this.shape(label).locator('.ff-body').boundingBox(); assert.ok(b, `no shape labelled "${label}"`); return b; }
  /** The open diagram as this browser stored it, once saving has caught up (it is saved a moment after each change). */
  async stored(): Promise<any> {
    // writes to the browser's storage land a little after each change: wait until it has held still for 250ms
    let last = '', file: any = null, since = Date.now();
    for (let i = 0; i < 80; i++) {
      file = await this.storedNow(); const now = JSON.stringify(file);
      if (now !== last) { last = now; since = Date.now(); } else if (Date.now() - since >= 250) return file;
      await this.page.waitForTimeout(50);
    }
    return file;
  }
  storedNow(): Promise<any> {
    return this.page.evaluate(() => new Promise(resolve => {
      const key = (document.querySelector('.dtab.on') as HTMLElement).dataset.key!;
      const open = indexedDB.open('cistem');
      open.onsuccess = () => { const get = open.result.transaction('docs').objectStore('docs').get(key); get.onsuccess = () => resolve(get.result?.file ?? null); };
    }));
  }
  async settle() { await this.page.waitForTimeout(120); }
  /** Open the import and export dialog: the toolbar's button, or on a narrow screen the same thing under "more". */
  async openIo() {
    if (await this.page.locator('#ioBtn').isVisible()) await this.page.click('#ioBtn');
    else { await this.page.click('#moreBtn'); await this.page.click('[data-menu="m-io"]'); }
  }
  /** Zoom out a step, `times` over: the zoom buttons, or on a narrow screen (which has none) a pinch, as a trackpad sends it. */
  async zoomOut(times = 1) {
    const buttons = await this.page.locator('#zout').isVisible();
    for (let i = 0; i < times; i++) {
      if (buttons) await this.page.click('#zout');
      else await this.page.locator('#stage svg').first().evaluate(svg => {
        const r = svg.getBoundingClientRect();
        svg.dispatchEvent(new WheelEvent('wheel', { deltaY: 18.2, ctrlKey: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
      });
    }
    await this.steadyView();
  }
  /** Fit the diagram to the view: the toolbar's button, or on a narrow screen the round one above the bottom bar. */
  async fit() {
    if (await this.page.locator('#zfit').isVisible()) await this.page.click('#zfit');
    else await this.page.click('#fitBtn');
    await this.steadyView();
  }
  /** Wait until the view has stopped moving (fit to view and selecting both slide it). */
  async steadyView() {
    // a slide can start a moment after the click: the view must hold still for 200ms
    let last = '', since = Date.now();
    for (let i = 0; i < 80; i++) {
      const now = await this.page.$eval('#ffWorld', e => e.getAttribute('transform') ?? '');
      if (now !== last) { last = now; since = Date.now(); } else if (Date.now() - since >= 200) return;
      await this.page.waitForTimeout(40);
    }
  }
}
setWorldConstructor(AppWorld);

Before(async function (this: AppWorld) {
  this.page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();   // a new context: nothing saved from before
});
After(async function (this: AppWorld) { await this.page?.context().close(); });

Given('I start a free-form diagram', async function (this: AppWorld) {
  await this.page.goto(BASE + '/app');
  await this.page.click('#newTabBtn');
  await this.page.click('[data-new="freeform"]');
  await this.page.waitForSelector('#ffSvg');
});

const TILE: Record<string, string> = { rectangle: 'rectangle', 'rounded box': 'rounded-box', ellipse: 'ellipse', diamond: 'diamond', hexagon: 'hexagon', cylinder: 'cylinder', document: 'document', frame: 'frame', text: 'text', 'block arrow': 'block-arrow' };
When('I add a(n) {word} and label it {string}', async function (this: AppWorld, kind: string, label: string) {
  await this.page.click(`[data-fftool="${TILE[kind] ?? kind}"]`);          // a kind not listed above is asked for by its own id
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); /* it takes focus just after it appears */                 // a new shape starts with its label being typed
  await this.page.keyboard.type(label);
  await this.page.keyboard.press('Enter');
  await this.settle();
});
When('I add a(n) {string} and label it {string}', async function (this: AppWorld, kind: string, label: string) {
  await this.page.click(`[data-fftool="${TILE[kind]}"]`);
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); /* it takes focus just after it appears */
  await this.page.keyboard.type(label);
  await this.page.keyboard.press('Enter');
  await this.settle();
});
When('I add a frame', async function (this: AppWorld) { await this.page.click('[data-fftool="frame"]'); await this.settle(); });
When('I add a rectangle and leave it without a label', async function (this: AppWorld) {
  await this.page.click('[data-fftool="rectangle"]'); await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); /* it takes focus just after it appears */ await this.page.keyboard.press('Escape'); await this.settle();
});

When('I drag {string} by {int}, {int}', async function (this: AppWorld, label: string, dx: number, dy: number) {
  const b = await this.box(label); this.was = { x: b.x, y: b.y };
  const x = b.x + b.width / 2, y = b.y + b.height / 2;          // the middle: inside every outline, and clear of the dots on the sides
  await this.page.mouse.move(x, y); await this.page.mouse.down();
  await this.page.mouse.move(x + 6, y + 6); await this.page.mouse.move(x + dx, y + dy, { steps: 10 });
  await this.page.mouse.up(); await this.settle();
});
When('I select {string}', async function (this: AppWorld, label: string) { const b = await this.box(label); await this.page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await this.settle(); });
When('I double-click {string} and type {string}', async function (this: AppWorld, label: string, text: string) {
  const b = await this.box(label); await this.page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); /* it takes focus just after it appears */ await this.page.keyboard.type(text); await this.page.keyboard.press('Enter'); await this.settle();
});
When('I change its label in the panel to {string}', async function (this: AppWorld, text: string) {
  await this.page.fill('[data-ff="label"]', text); await this.page.keyboard.press('Enter'); await this.settle();
});
When('I press Delete', async function (this: AppWorld) { await this.page.keyboard.press('Delete'); await this.settle(); });
When('I undo', async function (this: AppWorld) { await this.page.keyboard.press('Control+z'); await this.settle(); });
When('I redo', async function (this: AppWorld) { await this.page.keyboard.press('Control+Shift+z'); await this.settle(); });
When('I choose {string} in the panel', async function (this: AppWorld, button: string) { await this.page.getByRole('button', { name: button, exact: true }).click(); await this.settle(); });
When('I reload the page', async function (this: AppWorld) { await this.stored(); await this.page.reload(); await this.page.waitForSelector('#ffSvg'); await this.settle(); });
When('I note how wide {string} is', async function (this: AppWorld, label: string) { this.widths[label] = (await this.box(label)).width; });
When('I open this file:', async function (this: AppWorld, text: string) {
  await this.page.click('#ioBtn'); await this.page.fill('#json', text); await this.page.click('#loadJson'); await this.page.waitForSelector('#ffSvg'); await this.settle();
});

Then('I see {int} shape(s)', async function (this: AppWorld, n: number) { assert.equal(await this.page.locator('[data-shape]').count(), n); });
Then('I see a shape labelled {string}', async function (this: AppWorld, label: string) { assert.equal(await this.shape(label).count(), 1); });
Then('I see no shape labelled {string}', async function (this: AppWorld, label: string) { assert.equal(await this.shape(label).count(), 0); });
Then('the canvas says it is empty', async function (this: AppWorld) { assert.ok(await this.page.locator('#ffEmpty').isVisible()); });
Then('{string} has moved right and down', async function (this: AppWorld, label: string) {
  const b = await this.box(label); assert.ok(this.was && b.x > this.was.x + 40 && b.y > this.was.y + 40, `was ${JSON.stringify(this.was)}, now ${b.x}, ${b.y}`);
});
Then('{string} is back where it was', async function (this: AppWorld, label: string) {
  const b = await this.box(label); assert.ok(this.was && Math.abs(b.x - this.was.x) < 1 && Math.abs(b.y - this.was.y) < 1, `was ${JSON.stringify(this.was)}, now ${b.x}, ${b.y}`);
});
Then('{string} is wider than {string}', async function (this: AppWorld, a: string, b: string) { assert.ok((await this.box(a)).width > (await this.box(b)).width + 20); });
Then('{string} is as wide as it was', async function (this: AppWorld, label: string) { assert.ok(Math.abs((await this.box(label)).width - this.widths[label]) < 1); });
Then('{string} does not overlap {string}', async function (this: AppWorld, a: string, b: string) {
  const p = await this.box(a), q = await this.box(b);
  assert.ok(p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y, 'they overlap');
});
Then('the shapes from back to front are {string}', async function (this: AppWorld, labels: string) {
  assert.deepEqual(await this.page.locator('[data-shape] .ff-label').allTextContents(), labels.split(', '));
});
Then('the panel shows {string}', async function (this: AppWorld, text: string) { assert.ok((await this.page.locator('#sheetBody').innerText()).includes(text)); });
Then('the diagram is saved in this browser as a free-form canvas with {int} shape(s)', async function (this: AppWorld, n: number) {
  const file = await this.stored();
  assert.equal(file.kind, 'freeform'); assert.equal(file.model.formatVersion, 4); assert.equal(file.model.kind, 'freeform'); assert.equal(file.model.shapes.length, n);
});
Then('I am told {string}', async function (this: AppWorld, text: string) {
  await this.page.waitForFunction(t => document.body.innerText.includes(t), text, { timeout: 3000 });
});
Then('the label field in the panel has a rounded border and room round its text', async function (this: AppWorld) {
  const look = await this.page.locator('[data-ff="label"]').evaluate(el => { const c = getComputedStyle(el); return { radius: parseFloat(c.borderRadius), padding: parseFloat(c.paddingLeft) }; });
  assert.ok(look.radius >= 4 && look.padding >= 6, `the label field has a ${look.radius}px corner and ${look.padding}px of padding: the browser's own look`);
});

// The palette: its tiles, by the kind of shape each adds.
Then('the palette offers {string}', async function (this: AppWorld, list: string) {
  await this.page.waitForFunction(want => [...document.querySelectorAll('#palette [data-fftool], .pal [data-fftool]')].map(e => (e as HTMLElement).dataset.fftool).join(', ') === want, list, { timeout: 3000 })
    .catch(async () => { assert.equal(await this.page.$$eval('[data-fftool]', els => els.map(e => (e as HTMLElement).dataset.fftool).join(', ')), list); });
});
When('I search the palette for {string}', async function (this: AppWorld, text: string) { await this.page.fill('#palSearch', text); await this.settle(); });
Then('the palette finds {string}', async function (this: AppWorld, list: string) {
  await this.page.waitForSelector('[data-pal-result]');
  assert.equal(await this.page.$$eval('[data-pal-result]', els => els.map(e => (e as HTMLElement).dataset.palResult).join(', ')), list);
});
