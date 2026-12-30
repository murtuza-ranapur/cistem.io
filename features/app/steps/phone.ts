/** Steps for the app on a phone: a narrow screen worked by touch. */
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** A mid-size phone held upright. */
const PHONE = { width: 412, height: 839 };

/** A small tablet held upright: narrow enough for the details panel to lie along the bottom, too wide for the phone layout. */
const TABLET = { width: 820, height: 1100 };
async function screen(w: AppWorld, viewport: { width: number; height: number }, touch: boolean) {
  const browser = w.page.context().browser()!;
  await w.page.context().close();
  w.page = await (await browser.newContext({ viewport, hasTouch: touch, isMobile: touch })).newPage();
}
Given('I am on a phone', async function (this: AppWorld) { await screen(this, PHONE, true); });
Given('I am on a small tablet', async function (this: AppWorld) { await screen(this, TABLET, true); });
Given('I am on a wide screen', async function (this: AppWorld) { await screen(this, { width: 1400, height: 860 }, false); });

const centre = async (w: AppWorld, label: string) => { const b = await w.box(label); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
/** A point a third of the way along a line (away from its label), and how many screen pixels one diagram unit is. */
const onLine = (w: AppWorld, label: string) => w.page.locator(`[data-shape]:has(.ff-line-label tspan:text-is("${label}")) .ff-hit`)
  .evaluate((el: SVGGeometryElement) => { const p = el.getPointAtLength(el.getTotalLength() / 3), m = el.getScreenCTM()!; return { x: p.x * m.a + m.e, y: p.y * m.d + m.f, zoom: m.a }; });

When('I tap {string}', async function (this: AppWorld, label: string) { const c = await centre(this, label); await this.page.touchscreen.tap(c.x, c.y); await this.settle(); });
When('I tap the line {string}', async function (this: AppWorld, label: string) { const p = await onLine(this, label); await this.page.touchscreen.tap(p.x, p.y); await this.settle(); });
When('I tap {int} pixels below the line {string}', async function (this: AppWorld, by: number, label: string) {
  const p = await onLine(this, label); await this.page.touchscreen.tap(p.x, p.y + by); await this.settle();
});
Given('the diagram is zoomed out to a quarter size or less', async function (this: AppWorld) {
  for (let i = 0; i < 12 && (await onLine(this, 'reads')).zoom > 0.25; i++) await this.zoomOut();
  const { zoom } = await onLine(this, 'reads'); assert.ok(zoom <= 0.25, `still at ${zoom}`);
});

Then('the whole style toolbar is on the screen', async function (this: AppWorld) {
  await this.settle();
  const b = await this.page.locator('.ff-stylebar').boundingBox(); assert.ok(b, 'no style toolbar');
  const size = this.page.viewportSize()!;
  assert.ok(b.x >= 0 && b.x + b.width <= size.width, `the toolbar runs from ${Math.round(b.x)} to ${Math.round(b.x + b.width)} on a screen ${size.width} wide`);
  assert.ok(b.y >= 0 && b.y + b.height <= size.height, `the toolbar runs from ${Math.round(b.y)} down to ${Math.round(b.y + b.height)} on a screen ${size.height} tall`);
});
Then('the line is selected', async function (this: AppWorld) { assert.equal(await this.page.locator('.ff-line.on').count(), 1); });

When('I open the import and export dialog', async function (this: AppWorld) { await this.openIo(); await this.page.waitForSelector('#io'); await this.settle(); });
Then('every button in the dialog is on the screen', async function (this: AppWorld) {
  for (const button of await this.page.locator('#io button').all()) {
    const b = await button.boundingBox(), name = (await button.textContent()) || (await button.getAttribute('aria-label'));
    assert.ok(b && b.x >= 0 && b.x + b.width <= PHONE.width && b.y >= 0 && b.y + b.height <= PHONE.height, `"${name}" is off the screen`);
  }
});
Then('the style toolbar does not cover the line {string}', async function (this: AppWorld, label: string) {
  const bar = await this.page.locator('.ff-stylebar').boundingBox(), p = await onLine(this, label); assert.ok(bar, 'no style toolbar');
  assert.ok(p.y < bar.y || p.y > bar.y + bar.height, `the toolbar (${Math.round(bar.y)} to ${Math.round(bar.y + bar.height)}) lies over the line at ${Math.round(p.y)}`);
});

// ---- the top bar ----
const rect = (w: AppWorld, selector: string) => w.page.locator(selector).boundingBox();
const pickFromMenu = async (w: AppWorld, label: string) => { await w.page.getByRole('menu').getByText(label, { exact: true }).click(); await w.settle(); };

Then('the canvas has the whole screen', async function (this: AppWorld) {
  const stage = (await rect(this, '#stage'))!;
  assert.deepEqual([stage.x, stage.y, stage.width, stage.height], [0, 0, PHONE.width, PHONE.height]);
  assert.equal(await this.page.locator('#tabs').isVisible(), false, 'the row of tabs is showing');
});
Then('the title floats at the top left and undo at the top right, with the canvas showing between them', async function (this: AppWorld) {
  const title = (await rect(this, '#titleBtn'))!, undo = (await rect(this, '#undoBtn'))!;
  assert.ok(title.x > 4 && title.x < 24 && title.y > 4 && title.y < 40, `the title is at ${title.x}, ${title.y}`);
  assert.ok(undo.x > title.x + title.width, 'undo is not to the right of the title');
  // between the two, it is the canvas you touch
  const between = { x: (title.x + title.width + undo.x) / 2 - 22, y: title.y + title.height / 2 };
  assert.ok(await this.page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#stage'), [between.x, between.y]), 'something covers the canvas between the title and undo');
});
Then('nothing runs off the side of the screen', async function (this: AppWorld) {
  assert.equal(await this.page.evaluate(() => document.documentElement.scrollWidth), PHONE.width);
  for (const el of await this.page.locator('#top button:visible').all()) { const b = (await el.boundingBox())!; assert.ok(b.x >= 0 && b.x + b.width <= PHONE.width, `${await el.getAttribute('id')} is off the screen`); }
});
When('I tap the {string} button', async function (this: AppWorld, name: string) { await this.page.getByRole('button', { name, exact: true }).tap(); await this.settle(); });
Then('the shapes palette is closed', async function (this: AppWorld) { await this.page.waitForSelector('#palette.pal-pill', { state: 'attached' }); });
Then('the shapes palette is open', async function (this: AppWorld) { await this.page.waitForSelector('#palette.pal'); });

When('I answer {string}', async function (this: AppWorld, text: string) { await this.page.locator('.dlg input').fill(text); await this.page.keyboard.press('Enter'); await this.settle(); });
Then('the title reads {string}', async function (this: AppWorld, title: string) { await this.page.waitForFunction(t => document.querySelector('#titleBtn .tb-text')?.textContent === t, title); });
Then('I see the shape {string}', async function (this: AppWorld, label: string) { await this.box(label); });

When('I choose {string} under more', async function (this: AppWorld, label: string) {
  await this.page.locator('#moreBtn').tap(); await pickFromMenu(this, label); await this.steadyView().catch(() => {});
});
Then('the import and export dialog is open', async function (this: AppWorld) { await this.page.waitForSelector('#io'); });
Then('the details panel is showing', async function (this: AppWorld) { await this.page.waitForFunction(() => { const p = document.getElementById('inspector'); return !!p && !p.classList.contains('closed') && p.getBoundingClientRect().height > 40; }); });

Then('the tabs are showing', async function (this: AppWorld) { assert.equal(await this.page.locator('#tabs').isVisible(), true); });
Then('the {string} button is showing', async function (this: AppWorld, name: string) { assert.equal(await this.page.getByRole('button', { name, exact: true }).isVisible(), true); });
Then('there is no "more" button', async function (this: AppWorld) { assert.equal(await this.page.locator('#moreBtn').isVisible(), false); assert.equal(await this.page.locator('#titleBtn').isVisible(), false); });

// ---- the bottom bar ----
/** A button on the bottom bar, by its words (or, for the round + that has none, its name). */
const onBar = (w: AppWorld, label: string) => w.page.locator(`#bar [aria-label="${label}"]`).or(w.page.locator('#bar .bar-btn').filter({ has: w.page.getByText(label, { exact: true }) })).first();
Then('the bar offers {string}', async function (this: AppWorld, labels: string) {
  await this.page.waitForFunction(want => [...document.querySelectorAll('#bar .bar-label')].map(e => e.textContent).join(', ') === want, labels, { timeout: 4000 })
    .catch(async () => assert.equal((await this.page.locator('#bar .bar-label').allTextContents()).join(', '), labels));
});
Then('the bar reads {string}', async function (this: AppWorld, text: string) {
  await this.page.waitForFunction(want => document.querySelector('#barVerdict')?.textContent === want, text, { timeout: 4000 })
    .catch(async () => assert.equal(await this.page.locator('#barVerdict').textContent(), text));
});
When('I tap {string} on the bar', async function (this: AppWorld, label: string) { await onBar(this, label).tap(); await this.settle(); });
When('I tap {string} on the bar and choose {string} for {string}', async function (this: AppWorld, label: string, value: string, field: string) {
  await onBar(this, label).tap(); await this.page.locator(`#barTray [data-style="${field}"][data-value="${value}"]`).tap(); await this.settle();
});
When('I tap {string} on the bar and choose {string}', async function (this: AppWorld, label: string, item: string) { await onBar(this, label).tap(); await pickFromMenu(this, item); });
When('I type {string} and press Enter', async function (this: AppWorld, text: string) {
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit'); await this.page.keyboard.press('End'); await this.page.keyboard.type(text); await this.page.keyboard.press('Enter'); await this.settle();
});
Then('the style toolbar is not on the screen', async function (this: AppWorld) { assert.equal(await this.page.locator('.ff-stylebar').isVisible(), false); });
Then('the details panel is not showing', async function (this: AppWorld) {
  // on a phone it is a sheet, which isn't there at all when shut
  await this.settle(); const panel = this.page.locator('#inspector'), b = await panel.count() ? await panel.boundingBox() : null; assert.ok(!b || b.height < 4, 'the details panel is open');
});
Then('the choices are above the bar and clear of {string}', async function (this: AppWorld, label: string) {
  await this.steadyView();
  const tray = (await rect(this, '#barTray'))!, bar = (await rect(this, '#bar'))!, shape = await this.box(label);
  assert.ok(tray.y + tray.height <= bar.y, 'the choices run under the bar');
  assert.ok(shape.y + shape.height <= tray.y, `"${label}" (down to ${Math.round(shape.y + shape.height)}) is under the choices (from ${Math.round(tray.y)})`);
  const top = (await rect(this, '#top'))!; assert.ok(shape.y >= top.y + top.height, `"${label}" has slid under the title`);
});
Then('there is no bottom bar', async function (this: AppWorld) { assert.equal(await this.page.locator('#bar').count(), 0); });
Then('the diagram has {int} shape(s) and {int} line(s)', async function (this: AppWorld, shapes: number, lines: number) {
  const all = (await this.stored()).model.shapes as any[], drawn = all.filter(s => 'bends' in s).length;
  assert.deepEqual({ shapes: all.length - drawn, lines: drawn }, { shapes, lines });
});
Then('the bar has no verdict', async function (this: AppWorld) { await this.settle(); assert.equal(await this.page.locator('#barVerdict').count(), 0); });
Then('{string} on the bar has no background', async function (this: AppWorld, label: string) {
  assert.equal(await onBar(this, label).evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
});

// ---- sheets ----
// one sheet can be on its way out as the next comes up: the one meant is the one that is open
const sheet = (w: AppWorld) => w.page.locator('.sheet:not([data-ending-style]):not([data-closed])');
/** Wait for a sheet to finish sliding. */
const still = async (w: AppWorld) => { let last = -1; for (let i = 0; i < 40; i++) { const y = (await sheet(w).boundingBox())?.y ?? -2; if (y === last) return; last = y; await w.page.waitForTimeout(80); } };
async function dragSheet(w: AppWorld, by: number) {
  await still(w);
  const b = (await sheet(w).boundingBox())!, x = b.x + b.width / 2, from = b.y + 14;
  const cdp = await w.page.context().newCDPSession(w.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + by * i / 12 }] }); await w.page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach(); await w.page.waitForTimeout(450);
}
Then('the {string} sheet is open', async function (this: AppWorld, title: string) { await sheet(this).locator('.sheet-title', { hasText: title }).waitFor(); await still(this); });
Then('no sheet is open', async function (this: AppWorld) { await sheet(this).waitFor({ state: 'detached' }); });
Then('the sheet reaches the bottom of the screen', async function (this: AppWorld) { const b = (await sheet(this).boundingBox())!; assert.ok(Math.abs(b.y + b.height - PHONE.height) <= 1, `the sheet ends at ${b.y + b.height}`); });
Then('the sheet covers less than half the screen', async function (this: AppWorld) { await still(this); const b = (await sheet(this).boundingBox())!; assert.ok(b.y > PHONE.height / 2 && b.y < PHONE.height - 150, `the sheet starts at ${Math.round(b.y)}`); });
Then('the sheet fills the screen', async function (this: AppWorld) { await still(this); const b = (await sheet(this).boundingBox())!; assert.ok(b.y <= 2, `the sheet starts at ${Math.round(b.y)}`); });
Then('the bottom bar is away', async function (this: AppWorld) {
  await this.page.waitForFunction(() => { const b = document.getElementById('bar')!; return b.getBoundingClientRect().top >= innerHeight - 1 || getComputedStyle(b).opacity === '0'; });
});
Then('the bottom bar is back', async function (this: AppWorld) {
  await this.page.waitForFunction(() => { const b = document.getElementById('bar')!.getBoundingClientRect(); return getComputedStyle(document.getElementById('bar')!).opacity === '1' && b.bottom < innerHeight && b.bottom > innerHeight - 40; });
});
When('I tap an empty part of the canvas', async function (this: AppWorld) { await this.page.touchscreen.tap(380, 120); await this.settle(); });
When('I tap {string} in the sheet\'s head', async function (this: AppWorld, label: string) { await sheet(this).locator(`.sheet-head [aria-label="${label}"]`).tap(); await this.settle(); });
Then('the sheet has one {string} button, with no fill', async function (this: AppWorld, label: string) {
  const all = sheet(this).locator(`button[aria-label="${label}"]:visible`);
  assert.equal(await all.count(), 1);
  assert.equal(await all.evaluate(e => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)');
});
Then('the first thing on the bar is {string}', async function (this: AppWorld, label: string) { assert.equal(await this.page.locator('#bar .bar-label').first().textContent(), label); });
When('I tap the component {string}', async function (this: AppWorld, name: string) {
  const b = (await this.page.locator('[data-node]', { hasText: name }).first().boundingBox())!;
  await this.page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await this.settle();
});
Then('{string} is above the sheet', async function (this: AppWorld, label: string) {
  await this.steadyView(); await still(this);
  const s = await this.box(label), top = (await sheet(this).boundingBox())!.y;
  assert.ok(s.y + s.height < top, `"${label}" runs down to ${Math.round(s.y + s.height)}; the sheet starts at ${Math.round(top)}`);
  assert.ok(s.y > 56, `"${label}" has slid under the top bar`);
});
Then('the sheet shows {string}', async function (this: AppWorld, text: string) { await sheet(this).getByText(text, { exact: true }).first().waitFor(); });
When('I pick {string} from the sheet', async function (this: AppWorld, tool: string) { await still(this); await sheet(this).locator(`[data-fftool="${tool}"]`).tap(); await this.page.waitForTimeout(400); await this.page.keyboard.press('Escape'); await this.settle(); });
When('I tap above the sheet', async function (this: AppWorld) {
  await still(this);
  const top = (await sheet(this).boundingBox())!.y; assert.ok(top >= 40, `the sheet starts at ${top}: there is nothing above it to tap`);
  await this.page.touchscreen.tap(200, top / 2); await this.settle();
});
When('I drag the sheet up', async function (this: AppWorld) { await dragSheet(this, -420); });
When('I drag the sheet down', async function (this: AppWorld) { await dragSheet(this, 340); });
When("I tap the sheet's close button", async function (this: AppWorld) { await sheet(this).locator('.sheet-close').tap(); await this.settle(); });

// ---- the floating layout ----
Then('the bar offers {int} things to add', async function (this: AppWorld, n: number) { await this.settle(); assert.equal(await this.page.locator('#bar .bar-btn').count(), n); });
Then('every shape is clear of what floats over the canvas', async function (this: AppWorld) {
  await this.steadyView();
  const top = (await rect(this, '#top'))!, bar = (await rect(this, '#bar'))!;
  for (const el of await this.page.locator('[data-shape] .ff-body').all()) {
    const b = (await el.boundingBox())!;
    assert.ok(b.y >= top.y + top.height && b.y + b.height <= bar.y && b.x >= 0 && b.x + b.width <= PHONE.width, `a shape at ${Math.round(b.x)}, ${Math.round(b.y)} (${Math.round(b.width)} × ${Math.round(b.height)}) is under the title or the bar, or off the screen`);
  }
});
Then('the verdict floats just above the bar', async function (this: AppWorld) {
  const v = (await rect(this, '#barVerdict'))!, bar = (await rect(this, '#bar'))!;
  assert.ok(v.y + v.height <= bar.y && v.y + v.height > bar.y - 40, `the verdict ends at ${v.y + v.height}; the bar starts at ${bar.y}`);
});
Then('there are no zoom buttons', async function (this: AppWorld) { assert.equal(await this.page.locator('#zout').isVisible(), false); });
Then('the zoom buttons are showing, and there is no fit button over the canvas', async function (this: AppWorld) {
  assert.equal(await this.page.locator('#zout').isVisible(), true); assert.equal(await this.page.locator('#fitBtn').count(), 0);
});
When('I tap the fit button', async function (this: AppWorld) { await this.page.locator('#fitBtn').tap(); await this.steadyView(); });

// ---- projects: the sheet the title opens, and the sheets its dots open ----

const openProjects = async (w: AppWorld) => { await w.page.locator('#titleBtn').tap(); await sheet(w).locator('#drawer').waitFor(); await still(w); };
const sheetGone = (w: AppWorld) => sheet(w).waitFor({ state: 'detached' });
const diagramRow = (w: AppWorld, title: string) => w.page.locator('#drawer .ditem').filter({ has: w.page.locator('.dtitle', { hasText: new RegExp(`^${title}( (shared|open))*$`) }) });
const projectRow = (w: AppWorld, title: string) => w.page.locator('#drawer .prow').filter({ has: w.page.locator('.ptitle', { hasText: new RegExp(`^${title}$`) }) });
/** The titles listed, without the tags beside them. */
const listed = (w: AppWorld, selector: string) => w.page.locator(selector).evaluateAll(els => els.map(e => e.firstChild?.textContent?.trim() ?? ''));
const answer = async (w: AppWorld, text: string) => { await w.page.locator('.dlg input').fill(text); await w.page.keyboard.press('Enter'); await w.settle(); };

When('I tap the title', async function (this: AppWorld) { await openProjects(this); });
When('I tap the title and pick the diagram {string}', async function (this: AppWorld, title: string) {
  await openProjects(this); await diagramRow(this, title).tap(); await sheetGone(this); await this.settle();
});
When('I start a new {string} diagram from the projects', async function (this: AppWorld, kind: string) {
  await openProjects(this); await this.page.locator('#newDiagram').tap(); await pickFromMenu(this, kind); await sheetGone(this);
});
When('I tap "New project" in the sheet', async function (this: AppWorld) { await this.page.locator('#newProject').tap(); });
Given('there is another project {string}', async function (this: AppWorld, title: string) {
  // making a project opens it, so come back to the one the diagrams are in
  await this.page.locator('#newProject').tap(); await answer(this, title);
  await openProjects(this); await this.page.locator('[data-open-project]').tap(); await sheetGone(this); await this.settle();
  await openProjects(this);
});
Then('the sheet lists the diagrams {string} and {string}', async function (this: AppWorld, a: string, b: string) { assert.deepEqual((await listed(this, '#drawer .dtitle')).sort(), [a, b].sort()); });
Then('the sheet lists the diagram {string} only', async function (this: AppWorld, a: string) { assert.deepEqual(await listed(this, '#drawer .dtitle'), [a]); });
Then('the sheet lists the projects {string} and {string}', async function (this: AppWorld, a: string, b: string) { assert.deepEqual((await listed(this, '#drawer .ptitle')).sort(), [a, b].sort()); });

const dots = (w: AppWorld, what: string, title: string) => what === 'diagram' ? diagramRow(w, title).locator('[data-diagram-menu]') : projectRow(w, title).locator('[data-project-menu]');
Then('the dots beside the {word} {string} are showing and at least {int} px across', async function (this: AppWorld, what: string, title: string, size: number) {
  const el = dots(this, what, title), b = (await el.boundingBox())!;
  assert.ok(b.width >= size && b.height >= size, `the dots are ${b.width} by ${b.height}`);
  assert.equal(await el.evaluate(e => getComputedStyle(e).opacity), '1', 'the dots are see-through');
});
When('I tap the dots beside the {word} {string}', async function (this: AppWorld, what: string, title: string) {
  await dots(this, what, title).tap(); await sheet(this).locator('[role=menu]').waitFor(); await still(this);
});
When('I click the dots beside the diagram {string}', async function (this: AppWorld, title: string) { await diagramRow(this, title).hover(); await dots(this, 'diagram', title).click(); });
When('I choose {string} from the sheet', async function (this: AppWorld, label: string) { await still(this); await pickFromMenu(this, label); });
When('I confirm', async function (this: AppWorld) { await this.page.locator('#dlgOk').click(); await this.settle(); });
Then('it offers {string}, {string} and {string}', async function (this: AppWorld, a: string, b: string, c: string) {
  const has = (await this.page.getByRole('menu').locator('button').allTextContents()).map(t => t.replace('›', '').trim());
  for (const label of [a, b, c]) assert.ok(has.includes(label), `no "${label}" among ${has.join(', ')}`);
});
Then('every row of it is at least {int} px tall', async function (this: AppWorld, size: number) {
  for (const el of await sheet(this).locator('[role=menu] button').all()) { const b = (await el.boundingBox())!; assert.ok(b.height >= size, `"${await el.textContent()}" is ${b.height} px tall`); }
});
Then('the project {string} holds the diagram {string}', async function (this: AppWorld, project: string, title: string) {
  await openProjects(this);
  const row = projectRow(this, project), toggle = row.locator('.ptoggle');
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.tap();
  await row.locator('.dtitle', { hasText: title }).waitFor();
});

When('I open the projects panel', async function (this: AppWorld) { await this.page.locator('#drawerBtn').click(); await this.page.locator('#drawer').waitFor(); await this.page.waitForTimeout(250); });
Then('the projects are a panel down the left side', async function (this: AppWorld) {
  const b = (await rect(this, '#drawer'))!;
  assert.deepEqual([b.x, b.width], [12, 320]); assert.equal(await sheet(this).count(), 0, 'the projects are in a sheet');   // it floats, 12 px in from the edge
});
Then('a small menu pops up beside them, and no sheet is open', async function (this: AppWorld) {
  const m = (await rect(this, '.ctx.popmenu'))!; assert.ok(m.width < 300, `the menu is ${m.width} px wide`);
  assert.equal(await sheet(this).count(), 0);
});
Then('I do not see the shape {string}', async function (this: AppWorld, label: string) { await this.page.waitForFunction(l => ![...document.querySelectorAll('#stage text, #stage .label')].some(e => e.textContent === l), label); });

// ---- the load switch ----
Then('the load chip reads {string}', async function (this: AppWorld, text: string) { await this.page.locator('#barLens', { hasText: text }).waitFor(); });
Then('there is no load chip', async function (this: AppWorld) { await this.settle(); assert.equal(await this.page.locator('#barLens').count(), 0); });
When('I tap the load chip', async function (this: AppWorld) { await this.page.locator('#barLens').tap(); await this.settle(); });
When('I tap the verdict', async function (this: AppWorld) { await this.page.locator('#barVerdict').tap(); await sheet(this).locator('[role=menu]').waitFor(); await still(this); });
Then("the bar's verdict starts with {string}", async function (this: AppWorld, text: string) {
  await this.page.waitForFunction(want => document.querySelector('#barVerdict')?.textContent?.startsWith(want), text);
});
Then('the load chip floats above the bar on the left and is at least {int} px tall', async function (this: AppWorld, size: number) {
  const c = (await rect(this, '#barLens'))!, bar = (await rect(this, '#bar'))!;
  assert.ok(c.height >= size, `the chip is ${c.height} px tall`);
  assert.ok(c.y + c.height < bar.y, 'the chip is not above the bar'); assert.ok(c.x < 40, `the chip starts ${c.x} px in`);
});

// ---- the top pill ----
const pillIcons = (w: AppWorld) => w.page.evaluate(() => {
  const pill = document.querySelector('#top .actions')!.getBoundingClientRect();
  const icons = ['undoBtn', 'redoBtn', 'moreBtn'].map(id => { const b = document.getElementById(id)!, r = b.getBoundingClientRect(), s = b.querySelector('svg')!.getBoundingClientRect(); return { id, off: (s.x + s.width / 2) - (r.x + r.width / 2), down: (s.y + s.height / 2) - (r.y + r.height / 2), left: s.x, right: s.x + s.width }; });
  return { icons, before: icons[0].left - pill.x, after: pill.x + pill.width - icons[2].right };
});
Then('each icon in the top pill is in the middle of its button', async function (this: AppWorld) {
  for (const i of (await pillIcons(this)).icons) assert.ok(Math.abs(i.off) <= 0.75 && Math.abs(i.down) <= 0.75, `${i.id}'s icon is ${i.off.toFixed(1)} px across and ${i.down.toFixed(1)} px down from the middle`);
});
Then('the space before the first icon equals the space after the last', async function (this: AppWorld) {
  const { before, after } = await pillIcons(this);
  assert.ok(Math.abs(before - after) <= 1, `${before.toFixed(1)} px before, ${after.toFixed(1)} px after`);
});
