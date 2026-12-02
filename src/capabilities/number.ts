import * as z from 'zod';
import type { Capability } from '../core/properties';

export const number: Capability = {
  type: 'number',
  called: 'a number',
  schema: z.number(),
};
