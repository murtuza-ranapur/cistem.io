/**
 * The class diagram: types, their members, and how they relate. It is the canvas screen (../freeform) on a canvas
 * of the class kind; what is here is only what a class diagram adds: its panel, its palette, Organise, the keys.
 */
import { emptyCanvas } from '../../core/model';
import { clsToFile } from '../../domain/document';
import { parseClsAny, printCls } from '../../domain/cls';
import type { FreeDoc } from '../../domain/freeform';
import { hasMod } from '../../lib/browser';
import type { DiagramModule } from '../types';
import { freeform } from '../freeform';
import { copyAsText } from '../../store/clipboard';
import { addClass, importDoc, organise } from './actions';
import { classDoc } from './lens';
import { copy as copyClasses, paste as pasteClasses } from './clipboard';
import { QUICK } from './model';
import { Panel } from './Panel';
import { usePalette } from './Rail';

const blank = (): FreeDoc => ({ ...emptyCanvas('canvas-' + Math.random().toString(36).slice(2, 10), 'class'), style: { route: 'elbow' } });

function keydown(ev: KeyboardEvent): boolean {
  if (!hasMod(ev) && !ev.altKey) {
    if (ev.key.toLowerCase() === 'o') { organise(); return true; }
    // T: what is selected (or the whole diagram) as class text, to paste into code or a document
    if (ev.key.toLowerCase() === 't') { copyAsText(copyClasses() ?? printCls(classDoc())); return true; }
    if (/^[1-5]$/.test(ev.key)) { addClass(QUICK[+ev.key - 1]); return true; }
  }
  return freeform.keydown?.(ev) ?? false;
}

/** Shapes copied from a canvas are pasted the canvas screen's way; class text, Java, Kotlin or a Mermaid classDiagram is read in. */
function paste(text: string, at: Parameters<DiagramModule<'class'>['paste']>[1], repeat: number): boolean {
  if (freeform.paste(text, at, repeat)) return true;
  if (pasteClasses(text, repeat)) return true;
  const read = parseClsAny(text);
  if (read.doc.classes.length) { importDoc(read.doc, read.from === 'code' ? 'code' : read.from === 'mermaid' ? 'Mermaid' : 'text'); return true; }
  return false;
}

export const classes: DiagramModule<'class'> = {
  ...(freeform as unknown as DiagramModule<'class'>),
  kind: 'class',
  label: 'class',
  untitled: 'Untitled classes',
  blank,
  toFile: (doc, meta) => clsToFile(doc, meta),
  usePalette, Panel,
  barTools: ['class', 'relation', 'sticky'],
  // the panel always has something: a class, a relation, or the diagram's generators and Code tab
  panelFor: sel => !!sel,
  keydown, organise, paste,
  // copy and ⌘D are the canvas screen's: classes with the relations between them, and a copy gets a name of its own (the kind says how)
};
