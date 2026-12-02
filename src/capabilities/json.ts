import * as z from 'zod';
import type { Capability } from '../core/properties';

/** JSON kept as the text the user typed, so their layout and comments-in-progress survive. It must parse. */
export const json: Capability = {
  type: 'json',
  called: 'valid JSON',
  schema: z.string().refine(text => { try { JSON.parse(text); return true; } catch { return false; } }, 'must be valid JSON'),
};
