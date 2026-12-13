/** Steps for the logo: the mark in the header, and the page's icon. */
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

const arcsFill = (w: AppWorld) => w.page.locator('#homeBtn .logo-mark .lm-arcs').evaluate(el => getComputedStyle(el).fill);
/** The page's SVG icon, as text. */
const icon = async (w: AppWorld) => {
  const href = await w.page.locator('link[rel="icon"][type="image/svg+xml"]').evaluate((l: HTMLLinkElement) => l.href);
  const got = await w.page.request.get(href); assert.equal(got.status(), 200, `${href} is not served`);
  return got.text();
};

When('the browser is in its dark theme', async function (this: AppWorld) { await this.page.emulateMedia({ colorScheme: 'dark' }); await this.settle(); });
Then('the header shows the cistem.dev mark', async function (this: AppWorld) {
  const b = await this.page.locator('#homeBtn .logo-mark').boundingBox(); assert.ok(b && b.width >= 16 && b.height >= 16, 'no mark in the header');
});
Then("the mark's arcs are drawn in the logo's own colours", async function (this: AppWorld) { assert.match(await arcsFill(this), /^url\(/, 'the arcs have lost their gradient'); });
Then("the mark's arcs are the lighter indigo", async function (this: AppWorld) { assert.equal(await arcsFill(this), 'rgb(129, 140, 248)'); });
Then("the mark's peaks are not the deep navy", async function (this: AppWorld) {
  const fill = await this.page.locator('#homeBtn .logo-mark .lm-shade').evaluate(el => getComputedStyle(el).fill);
  assert.equal(fill, 'rgb(79, 70, 229)', 'the peaks would sink into a dark header');
});
Then("the page's icon is the mark on a rounded tile", async function (this: AppWorld) {
  const svg = await icon(this);
  assert.match(svg, /<rect class="tile"[^>]*rx="\d+"/, 'no rounded tile'); assert.match(svg, /class="lm-arcs"/, 'no mark');
});
Then("the icon's tile is the brand's deep navy", async function (this: AppWorld) { assert.match(await icon(this), /\.tile\{fill:#0F112E\}/); });
