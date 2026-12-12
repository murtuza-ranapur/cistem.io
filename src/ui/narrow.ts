/**
 * A narrow screen: a phone held upright. This is the one place that says how narrow.
 *
 * The page is marked with data-narrow while the screen is narrow, and every stylesheet keys off that mark
 * ([data-narrow] .thing), so no stylesheet knows the width. Code that must know asks here; almost none should.
 */
import { useSyncExternalStore } from 'react';

export const NARROW = '(max-width: 700px)';
const query = typeof matchMedia === 'function' ? matchMedia(NARROW) : null;
export const isNarrow = () => !!query?.matches;

// mark the page before anything is drawn, and keep the mark right as the window changes
const mark = () => document.documentElement.toggleAttribute('data-narrow', isNarrow());
if (query) { mark(); query.addEventListener('change', mark); }

/** The same, kept up to date as the window changes: for a component that only exists on a narrow screen. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    changed => { query?.addEventListener('change', changed); return () => query?.removeEventListener('change', changed); },
    isNarrow, () => false);
}
