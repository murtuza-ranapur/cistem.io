/** Steps for style: setting it on a shape and the canvas, and what a shape is drawn with. */
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { setCanvasStyle, setStyle } from '../../src/core/edits';
import { drawnCanvasStyle, drawnStyle, styleSource } from '../../src/core/style';
import type { CoreWorld } from './world';

/** "fillColor: blue, bold: true" → { fillColor: 'blue', bold: true } */
const parse = (text: string): Record<string, unknown> => Object.fromEntries(text.split(', ').map(pair => {
  const [name, value] = pair.split(': ');
  return [name, value === 'true' ? true : value === 'false' ? false : /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value];
}));
const source = { 'the shape itself': 'shape', 'its kind': 'kind', 'the canvas': 'canvas', 'the app': 'app' } as const;

Given('I set the style of {string} to {string}', function (this: CoreWorld, name: string, style: string) { this.apply(setStyle(name, parse(style))); });
When('I try to set the style of {string} to {string}', function (this: CoreWorld, name: string, style: string) { this.attempt(setStyle(name, parse(style))); });
Given('I set the canvas style {string}', function (this: CoreWorld, style: string) { this.apply(setCanvasStyle(parse(style))); });
When('I try to set the canvas style {string}', function (this: CoreWorld, style: string) { this.attempt(setCanvasStyle(parse(style))); });
When('I clear the style {string} of {string}', function (this: CoreWorld, field: string, name: string) { this.apply(setStyle(name, { [field]: null })); });
When("the app's default {string} becomes {string}", function (this: CoreWorld, field: string, value: string) {
  for (const set of Object.values(this.styles.sets)) for (const f of set.fields) if (f.name === field) f.appDefault = value;
});

Then('the {string} of {string} is drawn {string}, from {word} {word}', function (this: CoreWorld, field: string, name: string, value: string, a: string, b: string) {
  const s = this.shape(name), canvas = this.editor.current, definition = this.definitions[s.definition];
  assert.equal(String(drawnStyle(s, canvas, definition, this.styles)[field]), value);
  assert.equal(styleSource(s, canvas, definition, field), source[`${a} ${b}` as keyof typeof source]);
});
Then('the {string} of {string} is drawn {string}, from the shape itself', function (this: CoreWorld, field: string, name: string, value: string) {
  const s = this.shape(name), canvas = this.editor.current, definition = this.definitions[s.definition];
  assert.equal(String(drawnStyle(s, canvas, definition, this.styles)[field]), value);
  assert.equal(styleSource(s, canvas, definition, field), 'shape');
});
Then('{string} stores no style', function (this: CoreWorld, name: string) { assert.equal(this.shape(name).style, undefined); });
Then('the canvas background is {string}', function (this: CoreWorld, pattern: string) { assert.equal(drawnCanvasStyle(this.editor.current, this.styles).background, pattern); });
