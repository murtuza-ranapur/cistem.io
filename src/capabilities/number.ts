import type { Capability } from '../core/properties';

export const number: Capability = {
  type: 'number',
  called: 'a number',
  accepts: value => typeof value === 'number' && Number.isFinite(value),
};
