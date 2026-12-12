/**
 * A narrow screen: a phone held upright. This is the one place that says how narrow; the layout itself is in
 * narrow.css, which uses the same width. Almost nothing should need to ask: prefer CSS.
 */
export const NARROW = '(max-width: 700px)';
export const isNarrow = () => typeof matchMedia === 'function' && matchMedia(NARROW).matches;
