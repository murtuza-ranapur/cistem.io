/**
 * A kind of canvas: free-form, system, sequence, class. A canvas names its kind by id (Canvas.kind), as a shape
 * names its definition, and whoever opens the canvas hands the kind's catalogue to the editor. So the rest of the
 * core never knows which kinds exist, and a new kind is a new piece of data, not a change here.
 *
 * A kind says which shapes it accepts, and may lay an overlay on a shape's definition: Postgres on a system
 * canvas has a capacity; the same Postgres on a free-form canvas does not. The definition itself is never edited
 * for a kind's sake, so making Kafka work on a sequence canvas is one new adapter in the sequence kind.
 *
 * Free-form is the kind with no adapters.
 */
import type { Edit } from './commands/command';
import type { Box, Canvas, Definitions, Point, PropertyDefinition, Shape, ShapeDefinition, Size, Surface, ConnectorShape } from './model';
import type { DrawnEnd } from './geometry';
import { brokenSchema, type Capabilities, type Catalogue, type KindRule } from './properties';
import { Refused } from './edits';

/** What an overlay may change on a definition: how it looks and what it allows. Never its id, nor a property's type. */
export type Overrides = Partial<Pick<ShapeDefinition, 'name' | 'outline' | 'contentArea' | 'renderer' | 'style' | 'canContain' | 'connectable' | 'canHaveLogo' | 'defaultLogo' | 'about' | 'aliases' | 'size' | 'icon'>>;

/** How one kind of canvas changes one definition, and what it asks of a shape that takes part. */
export interface Adapter<Behaviour = unknown> {
  /** The id of the definition it lays over. */
  of: string;
  /** Only what differs. For each field the overlay's value wins; without one, the definition's. */
  overrides?: Overrides;
  /** Properties this kind adds. It cannot replace one the definition has. */
  adds?: PropertyDefinition[];
  /** A different default for a property the definition has. The property's type stays as it is. */
  changes?: Readonly<Record<string, { defaultValue: unknown }>>;
  /**
   * What this kind needs from the shape to take part (a system canvas: how it carries load). A shape whose
   * definition is listed but has no behaviour is decoration: a sticky note on a system canvas.
   */
  behaviour?: Behaviour;
  /**
   * The line that is drawn out of this shape: the id of a line this kind lists. On a system canvas a component is
   * joined with a call, not with the plain arrow the canvas also has. Without it: the first line the kind offers.
   * It says which line is made, never where its ends sit; that is each end's own (its shape and side).
   */
  joinsWith?: string;
  /**
   * The sides a line can be drawn out of. Without it, all four. A lifeline's head has them on its left and right:
   * a message runs sideways, and above and below the head are the sequence's own controls and its lifeline.
   */
  joinsFrom?: Surface[];
  /**
   * How a shape is drawn on this kind of canvas, worked out from the shape: a relation's ends from its type.
   * It sits under the shape's own style, so what the user sets on one shape still wins.
   */
  look?(shape: Shape): Record<string, unknown>;
  /**
   * How a shape may be changed by hand on this kind of canvas. Without it: moved freely and resized both ways.
   *   move "order": the kind places it by its order, so a drag changes the order, not a position.
   *   resize "width": its height follows what it holds. "none": its size follows what is inside it.
   * `width` are the least and most it can be made wide.
   */
  handling?: Handling;
}
export interface Handling {
  move?: 'free' | 'order'; resize?: 'both' | 'width' | 'none';
  /** `centred`: it is drawn about its middle (a lifeline's head on its line), so it grows on both sides at once. */
  width?: { min: number; max: number; centred?: boolean };
}
/** How a shape of `definition` may be handled on a canvas of `kind`. */
export const handlingOf = (kind: CanvasKind, definition: string): Required<Pick<Handling, 'move' | 'resize'>> & Pick<Handling, 'width'> => {
  const h = adapterFor(kind, definition)?.handling;
  return { move: h?.move ?? 'free', resize: h?.resize ?? 'both', width: h?.width };
};

/** Shapes a kind accepts, under one heading of its palette. */
export interface Category {
  name: string;
  definitions: string[];
  /** Accepted, but not offered in the palette: they are added some other way (a sticky note has its own tool). */
  hidden?: boolean;
}

export interface CanvasKind<Behaviour = unknown> {
  id: string;
  name: string;
  /** What it accepts, grouped. A definition that is not listed is not offered, and the editor refuses it. */
  categories: Category[];
  adapters: Adapter<Behaviour>[];
  /** Rules only this kind has: on a class canvas, no two classes share a name. */
  rules?: KindRule[];
  /**
   * Where its shapes are drawn, when that is worked out and not stored. A sequence stores the order of its steps;
   * where a lifeline or a message is drawn follows from the order. A shape it does not place is drawn where it is
   * stored, like any shape on a free-form canvas.
   */
  arrange?(canvas: Canvas): Arranged;
  /**
   * What else must change when the shapes `ids` are deleted, as edits to make first: on a sequence, a block's
   * branches go with it, and a note stops being over a lifeline that is gone. What deleting a shape does on every
   * canvas (what is inside it moves up; a connection goes with either shape it joins) is not said here.
   */
  onDelete?(canvas: Canvas, ids: string[]): Edit[];
  /**
   * Copies about to be pasted onto a canvas of this kind, changed to suit it: on a class canvas a copy of a class
   * is given a name no other class has. What pasting does on every canvas (new ids, where the copies go) is not
   * said here. `ids` has the id each copied shape's copy was given, for a kind whose shapes name each other in
   * their properties (a sequence's note is over lifelines).
   */
  onPaste?(canvas: Canvas, shapes: Shape[], ids: ReadonlyMap<string, string>): Shape[];
  /**
   * Where a line's ends are drawn on this kind of canvas, when that is not where they are on any canvas (see
   * `lineEnds`): a call joins a component's card at its header, on the side the other card lies. Nothing for a
   * line the kind has no say about (an end put on a side by hand, a line with bends, a plain arrow).
   */
  ends?(canvas: Canvas, line: ConnectorShape, boxOf: (id: string) => Box | undefined): { start?: DrawnEnd; end?: DrawnEnd } | undefined;
}

/** Where a kind draws the shapes it places: a box for each shape, and the points each line passes through. */
export interface Arranged {
  boxes: Map<string, Box>;
  lines: Map<string, Point[]>;
  /** How much room the arrangement takes, from 0, 0. */
  size: Size;
}

/**
 * What an editor checks a canvas of this kind against: each definition the kind lists, with the kind's overlay
 * laid on top. Refused when an overlay goes past its limits; if a kind needs more than that, it is a new shape.
 */
export function catalogueOf(kind: CanvasKind, base: Definitions, capabilities: Capabilities, styles?: Catalogue['styles']): Catalogue {
  const definitions: Record<string, ShapeDefinition> = {};
  for (const id of kind.categories.flatMap(c => c.definitions)) {
    const definition = base[id];
    if (!definition) throw new Refused(`the ${kind.name} kind lists "${id}", which is not a kind of shape`);
    definitions[id] = overlaid(kind, definition, kind.adapters.find(a => a.of === id), capabilities);
  }
  for (const a of kind.adapters) if (!definitions[a.of]) throw new Refused(`the ${kind.name} kind has an adapter for "${a.of}", which it does not list`);
  for (const a of kind.adapters) if (a.joinsWith !== undefined && !definitions[a.joinsWith]?.line) throw new Refused(`the ${kind.name} kind joins "${a.of}" with "${a.joinsWith}", which is not a line it lists`);
  return { definitions, capabilities, ...(styles && { styles }), ...(kind.rules && { rules: kind.rules }) };
}

function overlaid(kind: CanvasKind, definition: ShapeDefinition, adapter: Adapter | undefined, capabilities: Capabilities): ShapeDefinition {
  if (!adapter) return definition;
  const has = (name: string) => definition.properties.some(p => p.name === name);
  for (const p of adapter.adds ?? []) if (has(p.name)) throw new Refused(`the ${kind.name} kind cannot replace "${p.name}" of "${definition.id}": an overlay only adds properties`);
  for (const name of Object.keys(adapter.changes ?? {})) if (!has(name)) throw new Refused(`the ${kind.name} kind changes "${name}" of "${definition.id}", which has no such property`);
  const properties = [...definition.properties.map(p => adapter.changes?.[p.name] ? { ...p, defaultValue: adapter.changes[p.name].defaultValue } : p), ...(adapter.adds ?? [])];
  const result = { ...definition, ...adapter.overrides, properties };
  const broken = brokenSchema(result, capabilities);
  if (broken.length) throw new Refused(`"${definition.id}" on a ${kind.name} canvas: ${broken[0]}`);
  return result;
}

/** The kind's adapter for a definition, if it has one. */
export const adapterFor = <B>(kind: CanvasKind<B>, definition: string): Adapter<B> | undefined => kind.adapters.find(a => a.of === definition);

/** Whether shapes of this definition take part in the kind (it has behaviour for them), or are decoration there. */
export const takesPart = (kind: CanvasKind, definition: string): boolean => adapterFor(kind, definition)?.behaviour !== undefined;

/** What the kind's palette offers: its headings and the definitions under each, in order. Hidden categories are left out. */
export const offered = (kind: CanvasKind): Category[] => kind.categories.filter(c => !c.hidden);

/**
 * The line drawn out of a shape of `definition` on this kind of canvas: what its adapter says, else the first line
 * the kind offers (an arrow on free-form, a relation on a class canvas). None when the kind has no line.
 */
export const lineFrom = (kind: CanvasKind, definitions: Definitions, definition?: string): string | undefined =>
  (definition !== undefined ? adapterFor(kind, definition)?.joinsWith : undefined)
  ?? offered(kind).flatMap(c => c.definitions).find(id => definitions[id]?.line);

/** Under which heading of the kind's palette a definition is listed. */
export const categoryOf = (kind: CanvasKind, definition: string): string | undefined => kind.categories.find(c => c.definitions.includes(definition))?.name;
