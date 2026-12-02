import * as z from 'zod';
import type { Capability } from '../core/properties';

export const yesNo: Capability = {
  type: 'yes-no',
  called: 'yes or no',
  schema: z.boolean(),
};
