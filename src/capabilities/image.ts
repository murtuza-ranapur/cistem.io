import * as z from 'zod';
import type { Capability } from '../core/properties';

/**
 * A picture, kept in the diagram as a data URL. Only PNG, JPEG, WebP and GIF: no SVG, which can carry script.
 * Pictures are shrunk before they get here (see the free-form paste), so 3 MB is a generous ceiling.
 */
export const image: Capability = {
  type: 'image',
  called: 'a PNG, JPEG, WebP or GIF picture',
  schema: z.string().max(3_000_000).regex(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/),
};
