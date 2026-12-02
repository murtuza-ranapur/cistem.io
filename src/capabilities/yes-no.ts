import type { Capability } from '../core/properties';

export const yesNo: Capability = {
  type: 'yes-no',
  called: 'yes or no',
  accepts: value => typeof value === 'boolean',
};
