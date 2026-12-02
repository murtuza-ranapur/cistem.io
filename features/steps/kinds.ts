import type { ShapeDefinition } from '../../src/core/model';
import { inset } from '../../src/shapes/outline';

/** A kind of shape made up for a scenario: no outline, an 8 margin for content, and whatever the scenario says. */
export const kind = (id: string, more: Partial<ShapeDefinition> = {}): ShapeDefinition =>
  ({ id, version: 1, name: id, outline: { steps: [] }, contentArea: inset(8), canContain: false, connectable: true, canHaveLogo: false, properties: [], ...more });
