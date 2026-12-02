import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { add, remove, setLabel, setLogo, setProperty, Refused } from '../../src/core/edits';
import { change, openEditor } from '../../src/core/editor';
import { emptyCanvas, shapeById, type Canvas } from '../../src/core/model';
import { propertyValue } from '../../src/core/properties';
import { canvasById, pointAt, referencesTo, saveInto, shown, standAlone, withFreshReferences } from '../../src/core/project';
import { load, save } from '../../src/core/file';
import type { CoreWorld } from './world';
import { kind } from './kinds';

Given('the kind of shape {string}, which can have a logo and starts with {string}', function (this: CoreWorld, id: string, logo: string) {
  this.definitions = { ...this.definitions, [id]: { ...(this.definitions[id] ?? kind(id)), canHaveLogo: true, defaultLogo: logo } };
});

/** Change a SAVED diagram: apply an edit to it and save it straight back, as autosave would. */
const onSaved = (w: CoreWorld, diagram: string, edit: Parameters<typeof change>[1]) => {
  const canvas = canvasById(w.project, diagram) ?? emptyCanvas(diagram);
  w.project = saveInto(w.project, change(openEditor(canvas), edit, w.catalogue).current);
};
Given('a saved diagram {string} with a(n) {string} called {string}', function (this: CoreWorld, diagram: string, kindId: string, name: string) {
  onSaved(this, diagram, add(name, kindId, { x: 0, y: 0 }, { label: name }));
});
Given('on {string}, the {string} of {string} is set to {int}', function (this: CoreWorld, diagram: string, property: string, name: string, value: number) { onSaved(this, diagram, setProperty(name, property, value)); });
Given('on {string}, {string} has the logo {string}', function (this: CoreWorld, diagram: string, name: string, logo: string) { onSaved(this, diagram, setLogo(name, logo)); });
When('on {string}, {string} is relabelled {string}', function (this: CoreWorld, diagram: string, name: string, label: string) { onSaved(this, diagram, setLabel(name, label)); });
When('on {string}, {string} is deleted', function (this: CoreWorld, diagram: string, name: string) { onSaved(this, diagram, remove(name)); });

Given('I am drawing a diagram called {string}', function (this: CoreWorld, diagram: string) { this.editor = openEditor(emptyCanvas(diagram)); });
When('I save my diagram', function (this: CoreWorld) { this.project = saveInto(this.project, this.editor.current); });
/** Opening a diagram brings every reference's last-seen copy up to date. It is not an edit. */
When('I close my diagram and open it again', function (this: CoreWorld) {
  this.project = saveInto(this.project, this.editor.current);
  this.editor = openEditor(withFreshReferences(this.editor.current, this.catalogue));
});
When('I send my diagram to someone who does not have {string}', function (this: CoreWorld, diagram: string) {
  const file = JSON.stringify(save(this.editor.current, this.catalogue));
  this.project = { ...this.project, canvases: this.project.canvases.filter(c => c.id !== diagram) };
  this.editor = openEditor(load(file, this.catalogue).canvas);
});

const point = (w: CoreWorld, name: string, target: string, diagram: string) => pointAt(name, diagram, target, w.editor.current, w.catalogue);
const attempt = (w: CoreWorld, build: () => Parameters<typeof change>[1]) => { w.refusal = null; try { w.apply(build()); } catch (e) { if (!(e instanceof Refused)) throw e; w.refusal = e.message; } };
When('I point {string} at {string} on {string}', function (this: CoreWorld, name: string, target: string, diagram: string) { this.apply(point(this, name, target, diagram)); });
When('I try to point {string} at {string} on {string}', function (this: CoreWorld, name: string, target: string, diagram: string) { attempt(this, () => point(this, name, target, diagram)); });
When('I point {string} at {string}', function (this: CoreWorld, name: string, target: string) { this.apply(point(this, name, target, this.editor.current.id)); });
When('I try to point {string} at {string}', function (this: CoreWorld, name: string, target: string) { attempt(this, () => point(this, name, target, this.editor.current.id)); });
When('I make {string} stand on its own', function (this: CoreWorld, name: string) { this.apply(standAlone(this.shape(name), this.catalogue)); });
When('I try to make {string} stand on its own', function (this: CoreWorld, name: string) { attempt(this, () => standAlone(this.shape(name), this.catalogue)); });
When('I try to label {string} {string}', function (this: CoreWorld, name: string, label: string) { attempt(this, () => setLabel(name, label)); });
When('I give {string} the logo {string}', function (this: CoreWorld, name: string, logo: string) { this.apply(setLogo(name, logo)); });
When('I try to give {string} the logo {string}', function (this: CoreWorld, name: string, logo: string) { attempt(this, () => setLogo(name, logo)); });
When('I take the logo off {string}', function (this: CoreWorld, name: string) { this.apply(setLogo(name, null)); });

const show = (w: CoreWorld, name: string) => shown(w.shape(name), w.editor.current, w.catalogue);
Then('{string} shows the label {string}', function (this: CoreWorld, name: string, label: string) { assert.equal(show(this, name).label, label); });
Then('{string} shows the logo {string}', function (this: CoreWorld, name: string, logo: string) { assert.equal(show(this, name).logo, logo); });
Then('{string} shows no logo', function (this: CoreWorld, name: string) { assert.equal(show(this, name).logo, undefined); });
Then('{string} shows {string} as {int}', function (this: CoreWorld, name: string, property: string, value: number) {
  const s = show(this, name); assert.equal(propertyValue({ ...this.shape(name), properties: s.properties }, s.kind, property), value);
});
Then('{string} is still a {string}', function (this: CoreWorld, name: string, kindId: string) { assert.equal(this.shape(name).definition, kindId); });
Then('the link from {string} is intact', function (this: CoreWorld, name: string) { assert.ok(this.shape(name).reference); assert.equal(show(this, name).linkMissing, false); });
Then('the link from {string} is missing', function (this: CoreWorld, name: string) { assert.ok(this.shape(name).reference); assert.equal(show(this, name).linkMissing, true); });
Then('{string} stands for nothing', function (this: CoreWorld, name: string) { assert.equal(this.shape(name).reference, undefined); });
Then('{string} on {string} is pointed at from {string}', function (this: CoreWorld, target: string, diagram: string, from: string) {
  assert.deepEqual(referencesTo(this.project, diagram, target).map(r => `${r.shapeId} on ${r.canvasId}`).sort(), from.split(', ').sort());
});
Then('nothing points at {string} on {string}', function (this: CoreWorld, target: string, diagram: string) { assert.deepEqual(referencesTo(this.project, diagram, target), []); });
Then('on {string}, {string} is still labelled {string}', function (this: CoreWorld, diagram: string, name: string, label: string) {
  assert.equal(shapeById(canvasById(this.project, diagram) as Canvas, name)?.label, label);
});
