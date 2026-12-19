/**
 * Free-form: the kind of canvas that adds nothing. Every plain shape, no adapters. It is the base the other kinds
 * are measured against: whatever they show can also be drawn here by hand.
 */
import { FREEFORM } from '../core/model';
import type { CanvasKind } from '../core/kind';
import { plainShapes } from '../shapes/plain';

export const freeform: CanvasKind = {
  id: FREEFORM,
  name: 'Free-form',
  categories: [{ name: 'Shapes', definitions: plainShapes.map(d => d.id) }],
  adapters: [],
};
