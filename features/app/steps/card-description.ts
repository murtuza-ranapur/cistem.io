import { Then, When } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { toDoc } from '../../../src/kinds/system/convert';
import type { AppWorld } from './app';

/** The card that is drawn with this name. */
const cardOf = async (w: AppWorld, name: string) => w.page.locator('[data-node]').filter({ has: w.page.locator('text.name', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) });
const idOf = async (w: AppWorld, name: string) => (await (await cardOf(w, name)).getAttribute('data-node'))!;
const node = async (w: AppWorld, name: string) => { const id = await idOf(w, name); return toDoc((await w.stored()).model).nodes.find(n => n.id === id)!; };
/** The lines the card says under its name: a line starts at each tspan that is placed (it has an x). */
const lines = async (w: AppWorld, name: string) => (await cardOf(w, name)).locator('text.desc.said').evaluateAll(texts => {
  const out: string[] = [];
  for (const t of texts) for (const s of t.querySelectorAll('tspan')) { if (s.hasAttribute('x')) out.push(''); out[out.length - 1] += s.textContent; }
  return out;
});

Then('the card of {string} says {string}', async function (this: AppWorld, name: string, words: string) { assert.deepEqual(await lines(this, name), [words]); });
Then('the card of {string} says nothing under its name', async function (this: AppWorld, name: string) { assert.deepEqual(await lines(this, name), []); });
Then('the card of {string} says {int} lines under its name', async function (this: AppWorld, name: string, count: number) { assert.equal((await lines(this, name)).length, count); });
Then('the last line on the card of {string} ends with {string}', async function (this: AppWorld, name: string, end: string) { assert.ok((await lines(this, name)).at(-1)!.endsWith(end)); });
Then('on the card of {string} the word {string} is bold', async function (this: AppWorld, name: string, word: string) {
  const weight = await (await cardOf(this, name)).locator('text.desc tspan', { hasText: word }).first().evaluate(e => getComputedStyle(e).fontWeight);
  assert.ok(Number(weight) >= 600, `"${word}" is drawn at weight ${weight}`);
});
Then('the card of {string} is {int} tall', async function (this: AppWorld, name: string, h: number) {
  assert.equal(await (await cardOf(this, name)).locator('rect.body').evaluate(e => Number(e.getAttribute('height'))), h);
});

/** Measured as drawn: each card's text ends above its chips, and both end above the card's bottom edge. */
Then('on every card the text, the chips and the bottom edge follow one another', async function (this: AppWorld) {
  const cards = await this.page.locator('[data-node]').evaluateAll(all => all.map(c => {
    const box = (sel: string) => { const e = c.querySelector(sel) as SVGGraphicsElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return r.height ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null; };
    return { id: c.getAttribute('data-node'), body: box('rect.body')!, name: box('text.name')!, text: box('text.desc.said'), chips: box('g.sum') };
  }));
  for (const c of cards) {
    if (c.text) {
      assert.ok(c.text.top >= c.name.bottom - 4, `${c.id}: the text starts under the name`);
      assert.ok(c.text.left >= c.body.left + 11 && c.text.right <= c.body.right - 11, `${c.id}: the text is inside the card's sides (${c.text.right - c.body.right} past the right)`);
      assert.ok(c.text.bottom <= c.body.bottom - 2, `${c.id}: the text ends inside the card`);
      if (c.chips) assert.ok(c.chips.top >= c.text.bottom - 3, `${c.id}: the chips start under the text (${c.text.bottom - c.chips.top} over)`);
    }
    if (c.chips) assert.ok(c.chips.bottom <= c.body.bottom - 2, `${c.id}: the chips end inside the card`);
  }
});

When('I open the card of {string}', async function (this: AppWorld, name: string) {
  await this.page.locator(`[data-toggle="${await idOf(this, name)}"]`).click(); await this.settle();
});

Then("the panel's {string} field is a markdown editor", async function (this: AppWorld, path: string) {
  await this.page.waitForSelector(`.md-field[data-path="${path}"] .ProseMirror`);
});
When('I type {string} as the description', async function (this: AppWorld, words: string) {
  await this.page.click('.md-field[data-path="description"] .ProseMirror');
  await this.page.keyboard.type(words);
  await this.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await this.settle();
});
Then('the saved system has the description {string} on {string}', async function (this: AppWorld, words: string, name: string) {
  assert.equal(String((await node(this, name) as { description?: string }).description).trim(), words);
});
Then("the panel says the card shows {int} of the description's lines when it is opened", async function (this: AppWorld, count: number) {
  assert.match(await this.page.locator('.md-lines').innerText(), new RegExp(`\\b${count} of \\d+ lines`));
});

// ---------- typed on the card ----------

const EDITOR = '#ffEditRich';
const editorWords = (w: AppWorld) => w.page.locator(`${EDITOR} .note-prose`);

When('I double-click the description on the card of {string}', async function (this: AppWorld, name: string) {
  const words = (await cardOf(this, name)).locator('text.desc.said');
  this.describedAt = await words.evaluate((text: SVGGraphicsElement) => {
    const letters = text.getBBox(), toScreen = text.getScreenCTM()!;
    return { x: toScreen.e + letters.x * toScreen.a, y: toScreen.f + letters.y * toScreen.d };
  });
  const box = (await words.boundingBox())!;
  await this.page.mouse.dblclick(box.x + 20, box.y + 6);
  await this.page.waitForSelector(`${EDITOR} .ProseMirror-focused`);
});
Then('the description is typed on the card, formatted, where it is drawn', async function (this: AppWorld) {
  await this.steadyView();
  const at = await editorWords(this).evaluate(prose => { const first = prose.firstElementChild!.getBoundingClientRect(); return { x: first.left, y: first.top }; });
  const drawn = this.describedAt!;
  assert.ok(Math.abs(at.x - drawn.x) <= 1.5 && Math.abs(at.y - drawn.y) <= 1.5, `typed at ${JSON.stringify(at)}, drawn at ${JSON.stringify(drawn)}`);
  // formatted: the word that is bold on the card is bold in the editor, with no marks round it
  assert.equal(await editorWords(this).locator('strong').count() > 0, true);
  assert.ok(!(await editorWords(this).innerText()).includes('**'));
});
Then('its letters are the size and colour of the drawn ones', async function (this: AppWorld) {
  const typed = await editorWords(this).evaluate(prose => { const style = getComputedStyle(prose.querySelector('p')!); return { size: parseFloat(style.fontSize), colour: style.color }; });
  const drawn = await this.page.locator('[data-typing]').evaluate((text: SVGGraphicsElement) => { const style = getComputedStyle(text); return { size: parseFloat(style.fontSize) * text.getScreenCTM()!.a, colour: style.fill }; });
  assert.ok(Math.abs(typed.size - drawn.size) < 0.05, `size ${typed.size} for ${drawn.size}`);
  assert.equal(typed.colour, drawn.colour);
});
Then('the drawn description is hidden while it is typed', async function (this: AppWorld) {
  assert.equal(await this.page.locator('text.desc[data-typing]').evaluate(text => getComputedStyle(text).visibility), 'hidden');
});
When('I type {string} at the end of the description', async function (this: AppWorld, words: string) {
  await this.page.keyboard.press('Control+End');
  await this.page.keyboard.type(words);
});
When('I press Escape on the card', async function (this: AppWorld) { await this.page.keyboard.press('Escape'); await this.settle(); });
When('I press the canvas away from the card', async function (this: AppWorld) { await this.page.mouse.click(40, 700); await this.settle(); });
Then('the description is no longer being typed', async function (this: AppWorld) {
  assert.equal(await this.page.locator(EDITOR).count(), 0);
  assert.equal(await this.page.locator('[data-typing]').count(), 0);
});
Then('the card of {string} says {string} and then {string}', async function (this: AppWorld, name: string, first: string, second: string) {
  assert.deepEqual(await lines(this, name), [first, second]);
});
When('I double-click under the name on the card of {string}', async function (this: AppWorld, name: string) {
  const title = (await (await cardOf(this, name)).locator('text.name').boundingBox())!;
  await this.page.mouse.dblclick(title.x + 20, title.y + title.height + 8);
  await this.settle();
});
Then('the name of the card is being typed, not a description', async function (this: AppWorld) {
  await this.page.waitForFunction(() => document.activeElement?.id === 'ffEdit');
  assert.equal(await this.page.locator(EDITOR).count(), 0);
});
Then('the saved description of {string} ends with {string}', async function (this: AppWorld, name: string, end: string) {
  const description = String((await node(this, name) as { description?: string }).description);
  assert.ok(description.endsWith(end), description.slice(-60));
});
