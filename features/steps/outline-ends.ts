import { Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { storedBox } from '../../src/core/box';
import { attachPoint } from '../../src/core/geometry';
import type { Point, Surface } from '../../src/core/model';
import { onOutline } from '../../src/diagrams/freeform/onOutline';
import type { CoreWorld } from './world';

/** Where a line attached to a side of a shape is drawn to. */
function endOn(world: CoreWorld, name: string, side: Surface, position = 0.5): Point {
  const shape = world.shape(name), box = storedBox(shape);
  return onOutline({ at: attachPoint(box, side, position), side }, shape, world.definitions[shape.definition], box)!.at;
}
const near = (at: Point, x: number, y: number, slack: number) =>
  assert.ok(Math.abs(at.x - x) <= slack && Math.abs(at.y - y) <= slack, `it ends at ${at.x}, ${at.y}`);

Then('a line on the {string} of {string} ends at {float}, {float}', function (this: CoreWorld, side: Surface, name: string, x: number, y: number) {
  near(endOn(this, name, side), x, y, 0.01);
});
Then('a line on the {string} of {string} ends within {float} of {float}, {float}', function (this: CoreWorld, side: Surface, name: string, slack: number, x: number, y: number) {
  near(endOn(this, name, side), x, y, slack);
});
Then('a line {float} of the way along the {string} of {string} ends at {float}, {float}', function (this: CoreWorld, position: number, side: Surface, name: string, x: number, y: number) {
  near(endOn(this, name, side, position), x, y, 0.01);
});
Then('a line {float} of the way along the {string} of {string} ends within {float} of {float}, {float}', function (this: CoreWorld, position: number, side: Surface, name: string, slack: number, x: number, y: number) {
  near(endOn(this, name, side, position), x, y, slack);
});
