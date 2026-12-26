/** Steps for the bare view a view link opens (src/view/bare.ts). The server's answer is stood in for. */
import { Given, Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

const READY = 'html[data-view-ready]';

/** A stored free-form diagram, as the server answers a view link with it. */
function storedDiagram(labels: string[]) {
  const shapes = labels.map((label, index) => ({
    id: 's' + index, definition: 'rectangle', label,
    location: { x: index * 700, y: index * 420 }, size: { width: 120, height: 60 },
  }));
  const document = {
    version: 4, kind: 'freeform', meta: { title: 'Sketch', created: '2026-01-01T00:00:00Z', updated: '2026-01-01T00:00:00Z' },
    model: { id: 'c', formatVersion: 4, kind: 'freeform', shapes }, layout: {},
  };
  return { id: 'd1', title: 'Sketch', kind: 'freeform', version: 1, shared: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', document };
}

/** Every drawn shape's box on the screen. */
async function shapeBoxes(world: AppWorld) {
  return world.page.locator('[data-shape] .ff-body').evaluateAll(bodies => bodies.map(body => {
    const box = body.getBoundingClientRect();
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
  }));
}

Given('a view link {string} to a free-form diagram with the shapes {string} and {string}', async function (this: AppWorld, token: string, first: string, second: string) {
  const diagram = storedDiagram([first, second]);
  await this.page.route('**/api/share/view/*', route => {
    const asked = route.request().url().split('/').pop();
    if (asked === token) return route.fulfill({ contentType: 'application/json', body: JSON.stringify(diagram) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"not found"}' });
  });
});
Given('a window {int} by {int}', async function (this: AppWorld, width: number, height: number) {
  await this.page.setViewportSize({ width, height });
});

When('I open the view link {string}', async function (this: AppWorld, token: string) {
  await this.page.goto(`${this.base}/app?v=${token}`);
});
When('I open the view link {string} asking for the {word} theme', async function (this: AppWorld, token: string, theme: string) {
  await this.page.goto(`${this.base}/app?v=${token}&theme=${theme}`);
});

Then('the page is ready for a picture', async function (this: AppWorld) {
  await this.page.waitForSelector(READY, { state: 'attached' });
});
Then('the page is not ready for a picture', async function (this: AppWorld) {
  assert.equal(await this.page.locator(READY).count(), 0);
});
Then('none of the app\'s own parts are shown', async function (this: AppWorld) {
  const shown = await this.page.evaluate(() => {
    const parts = [...document.querySelectorAll('#app > :not(#stage), #stage > :not(svg):not(.notes-layer)')];
    return parts.filter(part => (part as HTMLElement).offsetParent !== null || part.getClientRects().length > 0).map(part => part.id || part.className);
  });
  assert.deepEqual(shown, []);
});
Then('the canvas fills the window', async function (this: AppWorld) {
  const stage = await this.page.locator('#stage').boundingBox();
  const window = this.page.viewportSize()!;
  assert.deepEqual([stage!.x, stage!.y, stage!.width, stage!.height], [0, 0, window.width, window.height]);
});
Then('every shape is inside the window', async function (this: AppWorld) {
  const window = this.page.viewportSize()!;
  const boxes = await shapeBoxes(this);
  assert.equal(boxes.length, 2);
  for (const box of boxes) {
    const inside = box.left >= 0 && box.top >= 0 && box.right <= window.width && box.bottom <= window.height;
    assert.ok(inside, `a shape at ${JSON.stringify(box)} is inside a window ${window.width} by ${window.height}`);
  }
});
Then('the diagram reaches to within {int} pixels of two facing edges of the window', async function (this: AppWorld, margin: number) {
  const window = this.page.viewportSize()!;
  const boxes = await shapeBoxes(this);
  const left = Math.min(...boxes.map(box => box.left)), right = window.width - Math.max(...boxes.map(box => box.right));
  const top = Math.min(...boxes.map(box => box.top)), bottom = window.height - Math.max(...boxes.map(box => box.bottom));
  const fillsAcross = left <= margin && right <= margin;
  const fillsDown = top <= margin && bottom <= margin;
  assert.ok(fillsAcross || fillsDown, `margins: left ${left}, right ${right}, top ${top}, bottom ${bottom}`);
});
Then('the page is {word}', async function (this: AppWorld, theme: string) {
  const scheme = await this.page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  assert.equal(scheme, theme);
});

When('I try to drag {string} by {int}, {int}', async function (this: AppWorld, _label: string, dx: number, dy: number) {
  const [first] = await shapeBoxes(this);
  this.viewedAt = first;
  const from = { x: (first.left + first.right) / 2, y: (first.top + first.bottom) / 2 };
  await this.page.mouse.move(from.x, from.y);
  await this.page.mouse.down();
  await this.page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await this.page.mouse.up();
});
Then('the shape {string} is where it was on the page', async function (this: AppWorld, _label: string) {
  const [first] = await shapeBoxes(this);
  assert.deepEqual(first, this.viewedAt);
});

Then('the page says the view link has ended', async function (this: AppWorld) {
  await this.page.waitForSelector('#viewEnded');
  assert.match(await this.page.locator('#viewEnded').innerText(), /has ended/);
});
