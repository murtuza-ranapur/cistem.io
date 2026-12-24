/**
 * Every kind of canvas there is, by id, and what a canvas of each is checked against. The one place that knows
 * them all: the core does not, and neither does any shape. Whoever opens a canvas looks its kind up here.
 */
import type { CanvasKind } from '../core/kind';
import { catalogueOf } from '../core/kind';
import type { Canvas } from '../core/model';
import type { Catalogue } from '../core/properties';
import { capabilities } from '../capabilities';
import { styles } from '../styles';
import { plainShapes } from '../shapes/plain';
import { freeform } from './freeform';
import { system, systemCatalogue } from './system';
import { sequence, sequenceCatalogue } from './sequence';
import { arrange as arrangeSequence } from './sequence/arrange';
import { arrange as arrangeSystem, ends as endsSystem } from './system/arrange';
import { classes, classCatalogue } from './class';

// a sequence's arrangement reads the canvas as a sequence, which needs the kind itself: so it is joined on here
const sequenceKind: CanvasKind = { ...sequence, arrange: canvas => arrangeSequence(canvas) };
// so is a system's: a card is as big as what it shows, an environment as what is inside it
const systemKind: CanvasKind = { ...system, arrange: canvas => arrangeSystem(canvas), ends: endsSystem };

export const kinds: Readonly<Record<string, CanvasKind>> = { [freeform.id]: freeform, [system.id]: systemKind, [sequence.id]: sequenceKind, [classes.id]: classes };

const freeformCatalogue: Catalogue = catalogueOf(freeform, Object.fromEntries(plainShapes.map(d => [d.id, d])), capabilities, styles);
const catalogues: Readonly<Record<string, Catalogue>> = { [freeform.id]: freeformCatalogue, [system.id]: systemCatalogue, [sequence.id]: sequenceCatalogue, [classes.id]: classCatalogue };

/** The kind of a canvas. One that names a kind this app does not have is treated as free-form. */
export const kindOf = (canvas: Pick<Canvas, 'kind'>): CanvasKind => kinds[canvas.kind] ?? freeform;
/** What a canvas is checked against: its kind's shapes, with the kind's adapters laid over them. */
export const catalogueFor = (canvas: Pick<Canvas, 'kind'>): Catalogue => catalogues[canvas.kind] ?? freeformCatalogue;
