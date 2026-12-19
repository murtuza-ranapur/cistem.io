/**
 * What every kind of diagram provides. The app shell (header, tabs, panel, keyboard, clipboard, right-click
 * menu) talks to the open diagram only through this, so adding a kind means adding one folder.
 */
import type { MenuItem } from '../ui/Menu';
import type { ComponentType, ReactNode } from 'react';
import type { Action } from '../actions/action';
import type { DiagramKind, DiagramFile, SystemFile, SequenceFile, ClassFile, FreeformFile } from '../domain/document';
import type { DocOf, Meta, Selection } from '../store/editor';
import type { Box, Point } from '../store/viewport';
import type { PaletteSection } from '../palette/types';

/** See DiagramModule.lens. */
export interface Lens {
  /** What it is called, as a heading: "Load". */
  label: string;
  /** What switching it on and off is called: "Show load", "Hide load". */
  show: string; hide: string;
  /** Whether it is on: as a hook, and read once. */
  useOn(): boolean;
  on(): boolean;
  toggle(): void;
  /** What else it offers while on, e.g. where the load is set. */
  more?(): MenuItem[];
}

export interface Verdict { status: 'ok' | 'warn' | 'crit' | 'none'; text: string; detail?: string; /** a tooltip with more */ title?: string; /** extra classes for the badge */ className?: string }

export interface DiagramModule<K extends DiagramKind = DiagramKind> {
  kind: K;
  /** "system", "sequence", "class" as shown on tabs. */
  label: string;
  untitled: string;
  /** A new, empty diagram of this kind. */
  blank(): DocOf<K>;
  toFile(doc: DocOf<K>, meta: Meta): AnyFile;

  /** The drawing surface. */
  Canvas: ComponentType;
  /** What the floating palette offers: sections of things to add or tools to pick (a hook: it may read state). */
  usePalette(): PaletteSection[];
  /** Double-clicking empty canvas opens quick add (search, then it lands where you clicked). */
  quickAdd?: boolean;
  /** Things to add that a narrow screen keeps on its bottom bar: keys of palette items. */
  barTools?: string[];
  /** What the bottom bar offers for the selection (a hook). Without it: duplicate and delete. */
  useBar?(): Bar;
  /** The details panel body. */
  Panel: ComponentType;
  /** Extra header items: beside the title (e.g. the system's load) and among the toolbar buttons. */
  HeaderInfo?: ComponentType;
  Tools?: ComponentType;
  /** Whether the panel has something to show for this selection (auto mode opens only then). */
  panelFor(sel: Selection | null): boolean;
  /** The header's status line. */
  verdict(doc: DocOf<K>): Verdict | null;
  /**
   * A way of looking at the diagram that can be switched on and off: the system's load model. With it off there is no
   * verdict. A wide screen has its own button for it (Tools); a narrow one builds its switch from this.
   */
  lens?: Lens;

  /** Everything drawn, for fit-to-view. */
  bounds(doc: DocOf<K>): Box | null;
  /** Its own fit-to-view, when centring `bounds` isn't right (e.g. a sequence reads from the top). */
  fit?(animated: boolean): void;
  /** The selected item's box, so the view can keep it clear of the panel. */
  selectionBox?(doc: DocOf<K>, sel: Selection): Box | null;
  /** What a right-click on `target` should select (null: empty canvas). */
  selectionAt(target: Element): Selection | null;

  /** The + menu's "Made from this diagram" section (null: nothing to make). */
  madeFrom?(): MadeFrom | null;

  /** Keys this diagram handles (after the app's own). Return true when handled. */
  keydown?(ev: KeyboardEvent): boolean;
  remove(): void;
  duplicate(): void;
  selectAll(): void;
  organise?(): void;

  /** The selection as clipboard text, or null when nothing copyable is selected. */
  copy(): string | null;
  /** Paste text (from this app or elsewhere). False when this kind can't use it. */
  paste(text: string, at: Point | null, repeat: number): boolean;
}

export interface MadeFrom {
  title: string;
  /** A sequence from a request path, starting at this component (null: no starting point). */
  pathStart: string | null;
  fromPath(): void;
  /** Other diagrams that can be made (e.g. a class diagram from a database's tables). */
  extra: { label: string; run(): void }[];
}
export type AnyFile = DiagramFile | SystemFile | SequenceFile | ClassFile | FreeformFile;

/** Something on a bar that changes the screen, not the diagram: start typing a label, open a panel. */
export interface Tool { id: string; label: string; icon: ReactNode; run(): void }

/** What a diagram gives the bottom bar for what is selected. */
export interface Bar {
  /** What can be done to the selection (see src/actions). */
  actions: Action[];
  tools: Tool[];
  /** Do an action, with the choice made. */
  run(action: Action, choice?: unknown): void;
  /** A picture of one of an action's choices. */
  Glyph: ComponentType<{ action: Action; value: unknown }>;
  /** All of an action's choices, to pick from. */
  Choices: ComponentType<{ action: Action; pick(choice: unknown): void }>;
}
