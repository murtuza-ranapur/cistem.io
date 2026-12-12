/**
 * A narrow screen: a phone held upright. This is the one place that says how narrow; the layout itself is in
 * narrow.css, which uses the same width. Almost nothing should need to ask: prefer CSS.
 */
import { useSyncExternalStore } from 'react';

export const NARROW = '(max-width: 700px)';
export const isNarrow = () => typeof matchMedia === 'function' && matchMedia(NARROW).matches;

/** The same, kept up to date as the window changes: for the one component that only exists on a narrow screen. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    changed => { const m = matchMedia(NARROW); m.addEventListener('change', changed); return () => m.removeEventListener('change', changed); },
    isNarrow, () => false);
}
