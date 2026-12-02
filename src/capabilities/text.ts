import * as z from 'zod';
import type { Capability } from '../core/properties';

export const text: Capability = {
  type: 'text',
  called: 'text',
  schema: z.string(),
};
