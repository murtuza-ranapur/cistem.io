import type { Capability } from '../core/properties';

export const text: Capability = {
  type: 'text',
  called: 'text',
  accepts: value => typeof value === 'string',
};
