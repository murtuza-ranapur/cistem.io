/**
 * The app's own code, as the server runs it.
 *
 * The server (backend/) is Java; what a diagram means is written here, in TypeScript. So that it is written once,
 * this file is bundled into one script (`bun run build:server`) which the server loads and calls
 * (backend/…/engine/AppCode.java). Each function takes and returns JSON text: nothing else crosses over.
 *
 * To give the server something more of the app's, add a function here.
 */
import { FORMAT_VERSION as CANVAS_FORMAT } from '../core/model';
import { classCanvas, FORMAT_VERSION, fromFile, toFile } from '../domain/document';
import { sanitizeCls, type ClassDoc } from '../domain/cls';
import { compute } from '../domain/engine';
import { layeredLayout } from '../kinds/system/layout';
import type { Doc } from '../domain/model';
import { noteToFile, sanitizeNotes } from '../domain/notes';
import { keepIds, parseCistem, printSeq, sanitizeSeq, type SeqDoc } from '../domain/seq';
import { toDoc as classesOfCanvas, type ClassCanvas } from '../kinds/class/convert';
import { withClasses } from '../kinds/class/merge';
import { toCanvas as sequenceToCanvas, toDoc as sequenceOfCanvas, type SequenceCanvas } from '../kinds/sequence/convert';
import { withSequence } from '../kinds/sequence/merge';
import { toCanvas as systemToCanvas, toDoc as systemOfCanvas, type SystemCanvas } from '../kinds/system/convert';
import { withSystem } from '../kinds/system/merge';
import { blankFree, freeModel, readFreeModel } from '../domain/freeform';
import { change, draw, drawingKit, erase, summaryOf } from './canvasTools';

/** A number as JSON can carry it: no capacity limit, or a load with nothing to divide by, is null. */
const finite = (n: number) => (Number.isFinite(n) ? n : null);

type Json = Record<string, any>;
/** A model that is a canvas: shapes, as every kind of diagram is stored now. */
const isCanvas = (model: unknown): model is Json => !!model && typeof model === 'object' && Array.isArray((model as Json).shapes);
const newCanvasId = () => 'canvas-' + Math.random().toString(36).slice(2, 10);
/**
 * A canvas as the server stores it. Which kinds of shape it uses is written by the app when it saves; what was
 * there may no longer be true, so it is left out. Sticky notes are beside the shapes, where the file keeps them.
 */
const asStored = (canvas: Json, kind: string): Json => { const { kinds: _kinds, notes: _notes, ...rest } = canvas; return { ...rest, formatVersion: CANVAS_FORMAT, kind }; };

/** A file of components and connections, with the lists a new or half-made one may not have yet. */
const withLists = (file: Json): Json => {
  const m = file.model && typeof file.model === 'object' ? file.model : {};
  return { ...file, model: { ...m, nodes: Array.isArray(m.nodes) ? m.nodes : [], edges: Array.isArray(m.edges) ? m.edges : [] }, layout: file.layout && typeof file.layout === 'object' ? file.layout : {} };
};
/** The system a file holds, whichever way it was saved: a canvas, or components and connections of any version. */
function systemOf(file: Json): Doc {
  if (!isCanvas(file.model)) return fromFile(withLists(file)).doc;
  const notes = sanitizeNotes(file.model.notes, file.layout?.notes);
  return { ...systemOfCanvas(file.model as unknown as SystemCanvas), ...(notes.length && { notes }) };
}

/** Runs one drawing tool by name. One that only reads answers with the canvas as it was. */
function drawingTool(tool: string, canvas: ReturnType<typeof blankFree>, request: Json): { canvas: ReturnType<typeof blankFree> } & Json {
  switch (tool) {
    case 'draw': return draw(canvas, request);
    case 'change': return change(canvas, request as Parameters<typeof change>[1]);
    case 'erase': return erase(canvas, request as Parameters<typeof erase>[1]);
    case 'read': return { canvas, ...summaryOf(canvas) };
    case 'kit': return { canvas, ...drawingKit(canvas) };
    default: throw new Error(`"${tool}" is not a drawing tool`);
  }
}

const api = {
  /**
   * A stored diagram as the server's tools read it. A system comes out as the tools work on it: components,
   * connections, environments and links in the model, positions and frames in the layout, whichever way it was
   * saved. A sequence or classes saved before canvases come out as a canvas. Anything else comes out as it is.
   */
  read(text: string): string {
    const file = JSON.parse(text) as Json, kind = file.kind ?? 'system', model = file.model ?? {}, layout = file.layout && typeof file.layout === 'object' ? file.layout : {};
    if (kind === 'freeform') return JSON.stringify({ ...file, model, layout });
    if (kind === 'sequence') {
      if (isCanvas(model)) return JSON.stringify({ ...file, model, layout });
      const canvas = asStored(sequenceToCanvas(sanitizeSeq(model), newCanvasId()) as unknown as Json, 'sequence');
      return JSON.stringify({ ...file, model: { ...canvas, ...(model.notes !== undefined && { notes: model.notes }) }, layout });
    }
    if (kind === 'class') {
      if (isCanvas(model)) return JSON.stringify({ ...file, model, layout });
      const { positions: _positions, ...rest } = layout;
      const canvas = asStored(classCanvas(sanitizeCls(model, layout.positions)) as unknown as Json, 'class');
      // sticky notes on the canvas are kept as they were, beside the shapes
      return JSON.stringify({ ...file, model: { ...canvas, ...(model.notes !== undefined && { notes: model.notes }) }, layout: rest });
    }
    const view = toFile(systemOf(file));
    return JSON.stringify({ ...file, version: FORMAT_VERSION, model: view.model, layout: view.layout });
  },

  /**
   * A system as it is stored: a canvas. `text` is the file as the tools leave it (components and connections);
   * `previous` is the model stored now ("null" when there is none). Shapes on it that are not part of the system
   * stay, and a part keeps what only the canvas knows about it (its group, the frame it is in, its other styles).
   */
  storeSystem(text: string, previous: string): string {
    const file = JSON.parse(text) as Json, before = JSON.parse(previous) as Json | null;
    const doc = fromFile(withLists(file)).doc;
    const canvas = isCanvas(before) ? withSystem(before as unknown as SystemCanvas, doc) : systemToCanvas(doc, newCanvasId());
    const notes = noteToFile(doc.notes);
    return JSON.stringify({
      ...file, version: FORMAT_VERSION,
      model: { ...asStored(canvas as unknown as Json, 'system'), ...(notes && { notes: notes.model }) },
      layout: notes ? { notes: notes.layout } : {},
    });
  },

  /** The sequence a canvas holds, as its text is read and written: lifelines and rows (and what it links to, and its notes). */
  sequenceOf(model: string): string {
    return JSON.stringify(sequenceOfCanvas(JSON.parse(model) as SequenceCanvas));
  },

  /**
   * A canvas holding the sequence `sequence`. Given the canvas it replaces ("null" when there is none), everything
   * on it that is not part of the sequence (a sticky note, text, a frame) stays.
   */
  sequenceCanvas(sequence: string, previous: string): string {
    const doc = JSON.parse(sequence) as SeqDoc, before = JSON.parse(previous) as Json | null;
    const canvas = (isCanvas(before) ? withSequence(before as unknown as SequenceCanvas, doc) : sequenceToCanvas(doc, newCanvasId())) as unknown as Json;
    const { uses: _uses, ...rest } = asStored(canvas, 'sequence');
    return JSON.stringify({ ...rest, ...(doc.uses && { uses: doc.uses }), ...(doc.notes ? { notes: doc.notes } : canvas.notes !== undefined && { notes: canvas.notes }) });
  },

  /** The classes and relations a canvas holds, as the tools take and return them. */
  classesOf(model: string): string {
    const { classes, relations } = classesOfCanvas(JSON.parse(model) as ClassCanvas);
    return JSON.stringify({ classes, relations });
  },

  /**
   * A canvas holding `classes` ({classes, relations}, already checked). Given the canvas it replaces ("null" when
   * there is none), a class that keeps its name keeps its shape (its place, look and notes), a relation that keeps
   * its id keeps its line, and every other shape on the canvas stays. A new class is given a place beside the rest.
   */
  classCanvas(classes: string, previous: string): string {
    const given = JSON.parse(classes) as Pick<ClassDoc, 'classes' | 'relations'>, before = JSON.parse(previous) as Json | null;
    if (!isCanvas(before)) return JSON.stringify(asStored(classCanvas({ ...given, pos: {} }) as unknown as Json, 'class'));
    const was = before as unknown as ClassCanvas;
    const canvas = withClasses(was, { ...given, pos: classesOfCanvas(was).pos }) as unknown as Json;
    return JSON.stringify({ ...asStored(canvas, 'class'), ...(before.notes !== undefined && { notes: before.notes }) });
  },


  /**
   * One of the drawing tools (./canvasTools.ts) on a canvas of any kind, as it is stored. `model` is the stored
   * model ("null" for a new free-form diagram); `request` is what the assistant asked for. Out come the model to
   * store and the tool's answer. What the file keeps beside the shapes (sticky notes, what a sequence links to)
   * stays as it was.
   */
  canvas(tool: string, model: string, request: string): string {
    const stored = JSON.parse(model) as Json | null;
    const before = stored ? readFreeModel(stored) : blankFree();
    const { canvas: after, ...answer } = drawingTool(tool, before, JSON.parse(request) as Json);
    return JSON.stringify({ model: { ...stored, ...freeModel(after) }, answer });
  },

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
