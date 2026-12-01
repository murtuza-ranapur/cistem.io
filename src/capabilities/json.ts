import type { Capability } from '../core/properties';

/** JSON kept as the text the user typed, so their layout and comments-in-progress survive. It must parse. */
export const json: Capability = {
  type: 'json',
  called: 'valid JSON',
  accepts: value => {
    if (typeof value !== 'string') return false;
    try { JSON.parse(value); return true; } catch { return false; }
  },
};
