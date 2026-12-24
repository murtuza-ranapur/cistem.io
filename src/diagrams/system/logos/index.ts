/**
 * The products' own logos, by kind of component. None are here yet: a kind without one keeps its line icon.
 *
 * To add one, put its SVG beside this file and add two lines, e.g. for Postgres:
 *
 *   import postgres from './postgres.svg' with { type: 'text' };
 *   export const LOGOS = { db: asImage(postgres) };
 *
 * The file is read as text and kept inside the app as a data: URL, so the logo is also drawn when a diagram is
 * exported as an image (a picture fetched from the server would be left out of the export).
 * Check each product's own rules for using its logo before adding it.
 */
export const asImage = (svg: string) => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);

export const LOGOS: Partial<Record<string, string>> = {};
