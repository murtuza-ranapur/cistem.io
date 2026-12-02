import type { Capability } from '../core/properties';

export const markdown: Capability = {
  type: 'markdown',
  called: 'text',
  accepts: value => typeof value === 'string',
};
