/** Steps for pictures: made in the page (a canvas drawn as PNG), then pasted or dropped as a real file would be. */
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

/** In the page: a w×h PNG (or an SVG) file in a DataTransfer, as the clipboard or a drop would carry it. */
const PICTURE = `async (w, h, svg) => {
  let file;
  if (svg) file = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'p.svg', { type: 'image/svg+xml' });
  else { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#3e8ad7'; g.fillRect(0, 0, w, h);
    file = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'p.png', { type: 'image/png' }); }
  const data = new DataTransfer(); data.items.add(file); return data;
}`;
async function paste(w: AppWorld, width: number, height: number, svg = false) {
  await w.page.evaluate(`(async () => { const data = await (${PICTURE})(${width}, ${height}, ${svg});
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`);
  await w.page.waitForTimeout(400); await w.settle();
}

When('I paste a {int} by {int} picture', async function (this: AppWorld, width: number, height: number) { await paste(this, width, height); });
When('I paste an SVG picture', async function (this: AppWorld) { await paste(this, 1, 1, true); });
When('I drop a {int} by {int} picture onto the canvas', async function (this: AppWorld, width: number, height: number) {
  const b = (await this.page.locator('#ffSvg').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await this.page.evaluate(`(async () => { const data = await (${PICTURE})(${width}, ${height}, false);
    document.getElementById('ffSvg').dispatchEvent(new DragEvent('drop', { dataTransfer: data, clientX: ${x}, clientY: ${y}, bubbles: true, cancelable: true })); })()`);
  await this.page.waitForTimeout(400); await this.settle();
});

const pictures = async (w: AppWorld) => (await w.stored()).model.shapes.filter((s: any) => s.definition === 'image');
Then('I see {int} picture(s)', async function (this: AppWorld, n: number) { assert.equal(await this.page.locator('#ffSvg image.ff-image').count(), n); });
Then('the picture is stored in the diagram', async function (this: AppWorld) {
  const [p] = await pictures(this); assert.match(p.properties.src, /^data:image\/(webp|jpeg);base64,/);
});
Then('the picture keeps its proportions, {int} by {int}', async function (this: AppWorld, width: number, height: number) {
  const [p] = await pictures(this); assert.deepEqual(p.size, { width, height });
});
Then('the stored picture is at most {int} wide', async function (this: AppWorld, most: number) {
  const [p] = await pictures(this);
  const width = await this.page.evaluate(src => new Promise<number>(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.src = src; }), p.properties.src);
  assert.ok(width <= most, `${width} wide`);
});
