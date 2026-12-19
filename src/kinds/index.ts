/**
 * Every kind of canvas there is, by id. The one place that knows them all: the core does not, and neither does
 * any shape. Whoever opens a canvas looks its kind up here and hands the kind's catalogue to the editor.
 */
import type { CanvasKind } from '../core/kind';
import { freeform } from './freeform';
import { system } from './system';
import { sequence } from './sequence';
import { classes } from './class';

export const kinds: Readonly<Record<string, CanvasKind>> = { [freeform.id]: freeform, [system.id]: system, [sequence.id]: sequence, [classes.id]: classes };
