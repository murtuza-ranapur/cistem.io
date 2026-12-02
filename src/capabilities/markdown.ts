import * as z from 'zod';
import type { Capability } from '../core/properties';

export const markdown: Capability = {
  type: 'markdown',
  called: 'text',
  schema: z.string(),
};
