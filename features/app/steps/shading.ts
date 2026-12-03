import { Given, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import type { AppWorld } from './app';

Given('a free-form diagram with a cylinder {string}', async function (this: AppWorld, label: string) {
  const file = { version: 4, kind: 'freeform', meta: { title: 'Shading' }, layout: {}, model: { formatVersion: 3, id: 'c', shapes: [
    { id: 'db', definition: 'cylinder', location: { x: 0, y: 0 }, size: { width: 160, height: 100 }, label }] } };
  await this.page.goto(this.base + '/app');
  await this.page.click('#ioBtn'); await this.page.fill('#json', JSON.stringify(file)); await this.page.click('#loadJson');
  await this.page.waitForSelector('#ffSvg'); await this.page.click('#zfit'); await this.steadyView();
  for (let i = 0; i < 2; i++) await this.page.click('#zout');
  await this.steadyView();
});
Given('the {word} theme', async function (this: AppWorld, theme: string) {
  await this.page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme); await this.page.waitForTimeout(100);
});

/** How light the body and the top look on the page, 0 to 255: the body's fill over the page, the top's shade over that. */
const lightness = (w: AppWorld, label: string) => w.shape(label).evaluate((g: Element) => {
  const parse = (c: string) => { const x = document.createElement('canvas').getContext('2d')!; x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const over = (c: number[], under: number[]) => { const k = c[3] / 255; return [0, 1, 2].map(i => c[i] * k + under[i] * (1 - k)); };
  const page = parse(getComputedStyle(document.body).backgroundColor || '#fff');
  const body = over(parse(getComputedStyle(g.querySelector('.ff-fill')!).fill), page), top = over(parse(getComputedStyle(g.querySelector('.ff-shade')!).fill), body);
  const l = (c: number[]) => (c[0] + c[1] + c[2]) / 3;
  return { body: l(body), top: l(top) };
});
Then('the top of {string} is darker than its body', async function (this: AppWorld, label: string) {
  const { top, body } = await lightness(this, label); assert.ok(top < body - 2, `top ${top.toFixed(0)}, body ${body.toFixed(0)}`);
});
Then('the top of {string} is lighter than its body', async function (this: AppWorld, label: string) {
  const { top, body } = await lightness(this, label); assert.ok(top > body + 2, `top ${top.toFixed(0)}, body ${body.toFixed(0)}`);
});
