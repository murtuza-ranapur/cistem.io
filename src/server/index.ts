/**
 * The app's own code, as the server runs it.
 *
 * The server (backend/) is Java; what a diagram means is written here, in TypeScript. So that it is written once,
 * this file is bundled into one script (`bun run build:server`) which the server loads and calls
 * (backend/…/engine/AppCode.java). Each function takes and returns JSON text: nothing else crosses over.
 *
 * To give the server something more of the app's, add a function here.
 */
import { fromFile } from '../domain/document';
import { compute } from '../domain/engine';
import { layeredLayout } from '../domain/layout';
import { keepIds, parseCistem, printSeq, type SeqDoc } from '../domain/seq';

/** A number as JSON can carry it: no capacity limit, or a load with nothing to divide by, is null. */
const finite = (n: number) => (Number.isFinite(n) ? n : null);

const api = {
  /** The load a system diagram carries: a diagram file (of any version) in, the engine's results out. */
  compute(file: string): string {
    const { doc } = fromFile(JSON.parse(file));
    const r = compute(doc);
    return JSON.stringify({
      nodes: Object.fromEntries(Object.entries(r.nodes).map(([id, n]) => [id, { ...n, cap: finite(n.cap), util: finite(n.util) }])),
      edges: r.edges,
      crossings: r.crossings,
      verdict: { ...r.verdict, node: r.verdict.node?.id ?? null },
    });
  },

  /** Where Organise puts a system diagram: a diagram file in, a place for every component and a frame for every environment out. */
  organise(file: string): string {
    return JSON.stringify(layeredLayout(fromFile(JSON.parse(file)).doc));
  },

  /** A sequence written as text, read: its lifelines and rows, and what is wrong with the text (line by line). */
  readSequence(text: string): string {
    return JSON.stringify(parseCistem(text));
  },

  /** A sequence (lifelines and rows) written as text. */
  writeSequence(sequence: string): string {
    return printSeq(JSON.parse(sequence) as SeqDoc);
  },

  /** A sequence read from new text, keeping what the text does not say (row ids, styles, notes, links) from the one before. */
  keepFromBefore(before: string, after: string): string {
    return JSON.stringify(keepIds(JSON.parse(before) as SeqDoc, JSON.parse(after) as SeqDoc));
  },
};
export type AppCode = typeof api;

(globalThis as { cistem?: AppCode }).cistem = api;
