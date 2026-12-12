/** Steps for the app on a phone: a narrow screen worked by touch. */
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** A mid-size phone held upright. */
const PHONE = { width: 412, height: 839 };

Given('I am on a phone', async function (this: AppWorld) {
  const browser = this.page.context().browser()!;
  await this.page.context().close();
  this.page = await (await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })).newPage();
});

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
  for (let i = 0; i < 12 && (await onLine(this, 'reads')).zoom > 0.25; i++) { await this.page.click('#zout'); await this.steadyView(); }
  const { zoom } = await onLine(this, 'reads'); assert.ok(zoom <= 0.25, `still at ${zoom}`);
});

Then('the whole style toolbar is on the screen', async function (this: AppWorld) {
  await this.settle();
  const b = await this.page.locator('.ff-stylebar').boundingBox(); assert.ok(b, 'no style toolbar');
  assert.ok(b.x >= 0 && b.x + b.width <= PHONE.width, `the toolbar runs from ${Math.round(b.x)} to ${Math.round(b.x + b.width)} on a screen ${PHONE.width} wide`);
  assert.ok(b.y >= 0 && b.y + b.height <= PHONE.height, `the toolbar runs from ${Math.round(b.y)} down to ${Math.round(b.y + b.height)} on a screen ${PHONE.height} tall`);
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

Then('the top bar is {int} pixels tall', async function (this: AppWorld, px: number) { assert.equal(Math.round((await rect(this, '#top'))!.height), px); });
Then('the canvas starts right under the top bar', async function (this: AppWorld) {
  const top = (await rect(this, '#top'))!, stage = (await rect(this, '#stage'))!;
  assert.equal(Math.round(stage.y), Math.round(top.y + top.height));
  assert.equal(await this.page.locator('#tabs').isVisible(), false, 'the row of tabs is showing');
});
Then('nothing runs off the side of the screen', async function (this: AppWorld) {
  assert.equal(await this.page.evaluate(() => document.documentElement.scrollWidth), PHONE.width);
  for (const el of await this.page.locator('#top button:visible').all()) { const b = (await el.boundingBox())!; assert.ok(b.x >= 0 && b.x + b.width <= PHONE.width, `${await el.getAttribute('id')} is off the screen`); }
});
When('I tap the {string} button', async function (this: AppWorld, name: string) { await this.page.getByRole('button', { name, exact: true }).tap(); await this.settle(); });
Then('the shapes palette is closed', async function (this: AppWorld) { await this.page.waitForSelector('#palOpen'); });
Then('the shapes palette is open', async function (this: AppWorld) { assert.equal(await this.page.locator('#palOpen').count(), 0); });

When('I tap the title and choose {string}', async function (this: AppWorld, label: string) { await this.page.locator('#titleBtn').tap(); await pickFromMenu(this, label); });
When('I tap the title and choose {string}, then {string}', async function (this: AppWorld, first: string, second: string) {
  await this.page.locator('#titleBtn').tap(); await pickFromMenu(this, first); await pickFromMenu(this, second);
});
When('I answer {string}', async function (this: AppWorld, text: string) { await this.page.getByRole('dialog').locator('input').fill(text); await this.page.keyboard.press('Enter'); await this.settle(); });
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
