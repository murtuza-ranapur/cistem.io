/**
 * Saving and loading a canvas.
 *
 * A saved canvas is the canvas itself as JSON, plus `kinds`: which version of each kind of shape it was made
 * with. Undo history is never saved.
 *
 * `formatVersion` says which shape of this model wrote the file. When the model changes, the number goes up and
 * a migration is added here; an older file is upgraded one step at a time as it is opened. Anything in a file
 * that this version does not know about is kept and written back, so opening a newer file's extras in an older
 * app does not destroy them.
 *
 * After upgrading, the file is checked against the canvas schema (src/core/schema.ts). A file that doesn't fit
 * is refused with a sentence that says which shape and which field.
 */
import { FORMAT_VERSION, FREEFORM, type Canvas } from './model';
import { canvas as canvasSchema, problem } from './schema';
import { Refused } from './edits';
import { brokenRules } from './rules';
import type { Catalogue } from './properties';

/** What is on disk: a canvas, and the version of every kind of shape it uses. */
export interface CanvasFile extends Canvas {
  kinds: Record<string, number>;
}

/** Upgrades a file from one format to the next. Keyed by the format it upgrades FROM. */
export type Migrations = Readonly<Record<number, (file: Record<string, unknown>) => Record<string, unknown>>>;

type Loose = Record<string, unknown>;
/** Format 1 had a yes-or-no style, `curved`. Format 2 has `route` (straight, curved, elbow) in its place. */
const curvedToRoute = (style: unknown): unknown => {
  if (!style || typeof style !== 'object' || !('curved' in style)) return style;
  const { curved, ...rest } = style as Loose;
  return curved === true ? { ...rest, route: 'curved' } : rest;
};

const floating = (shape: Loose, which: 'start' | 'end') => {
  const end = shape[which];
  return end && typeof end === 'object' && 'shape' in end ? { [which]: { shape: (end as Loose).shape } } : {};
};

export const migrations: Migrations = {
  1: file => ({
    ...file,
    ...('style' in file && { style: curvedToRoute(file.style) }),
    shapes: Array.isArray(file.shapes) ? file.shapes.map((s: Loose) => ('style' in s ? { ...s, style: curvedToRoute(s.style) } : s)) : file.shapes,
  }),
  // Format 2 gave every attached end a side, picked once as the line was drawn. Format 3 lets an end float, and
  // every end from an older file does: so its lines follow their shapes round from now on.
  2: file => ({ ...file, shapes: Array.isArray(file.shapes) ? file.shapes.map((s: Loose) => ({ ...s, ...floating(s, 'start'), ...floating(s, 'end') })) : file.shapes }),
  // Format 4 has a canvas name its kind. Until then there was one kind of canvas on this model: free-form.
  3: file => ({ ...file, kind: typeof file.kind === 'string' ? file.kind : FREEFORM }),
};

export function save(canvas: Canvas, catalogue: Catalogue): CanvasFile {
  const kinds: Record<string, number> = {};
  for (const s of canvas.shapes) { const d = catalogue.definitions[s.definition]; if (d) kinds[d.id] = d.version; }
  return { ...canvas, formatVersion: FORMAT_VERSION, kinds };
}

export interface Loaded {
  canvas: Canvas;
  /** Things the person opening the file should know. The canvas opens all the same. */
  notes: string[];
}

export interface LoadOptions { current?: number; migrations?: Migrations }

/** Open a saved canvas. Throws Refused when it is not a canvas this app can read at all. */
export function load(text: string, catalogue: Catalogue, { current = FORMAT_VERSION, migrations: steps = migrations }: LoadOptions = {}): Loaded {
  let file: Record<string, unknown>;
  try { file = JSON.parse(text); } catch { throw new Refused('this is not a cistem canvas file'); }
  if (typeof file !== 'object' || file === null || typeof file.formatVersion !== 'number') throw new Refused('this is not a cistem canvas file');

  const written = file.formatVersion;
  if (written > current) throw new Refused(`this file was saved by a newer cistem (format ${written}); this one reads up to format ${current}`);
  const notes: string[] = [];
  for (let from = written; from < current; from++) {
    const upgrade = steps[from];
    if (!upgrade) throw new Refused(`this file is in format ${written}, which this cistem can no longer read`);
    file = { ...upgrade(file), formatVersion: from + 1 };
  }
  if (written < current) notes.push(`upgraded from format ${written} to ${current}`);
  if (!Array.isArray(file.shapes) || typeof file.id !== 'string') throw new Refused('this is not a cistem canvas file');
  const checked = canvasSchema.safeParse(file);
  if (!checked.success) throw new Refused(`this file is damaged: ${problem(checked.error, path => named(file, path))}`);

  // `kinds` belongs to the file, not the canvas: it is worked out again on every save
  const { kinds, ...canvas } = file as unknown as CanvasFile;
  for (const [id, version] of Object.entries(kinds ?? {})) {
    const now = catalogue.definitions[id];
    if (now && now.version !== version) notes.push(`"${now.name}" has changed since this was saved (version ${version} then, ${now.version} now)`);
  }
  notes.push(...new Set(brokenRules(canvas, catalogue)));
  return { canvas, notes };
}

/** A shape in a file is named by its id when it has one: `shape "Orders"`, else by its place: `shape 3`. */
function named(file: Record<string, unknown>, path: PropertyKey[]): { where: string; rest: PropertyKey[] } {
  if (path[0] !== 'shapes' || typeof path[1] !== 'number') return { where: '', rest: path };
  const id = (file.shapes as { id?: unknown }[])[path[1]]?.id;
  return { where: typeof id === 'string' ? `shape "${id}"` : `shape ${path[1] + 1}`, rest: path.slice(2) };
}
