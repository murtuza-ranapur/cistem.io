/**
 * Schemas: what each part of the model looks like, as data that can be checked and exported.
 *
 * The same schemas check a file as it is opened, check the values of every edit, and export as JSON Schema
 * (`toJSONSchema`), so the Java server and Claude's tools check against exactly what the browser does.
 * Objects are loose: a field this version doesn't know about is kept, so a newer file's extras survive.
 */
import * as z from 'zod';
import type { Canvas, Connection, Measure, Path, Point, Reference, Shape, Size } from './model';

export const point = z.object({ x: z.number(), y: z.number() });
export const size = z.object({ width: z.number(), height: z.number() });
export const surface = z.enum(['left', 'right', 'top', 'bottom']);
export const connection = z.object({ shape: z.string(), surface: surface.optional(), position: z.number().optional() });

export const measure = z.looseObject({ fraction: z.number(), offset: z.number(), offsetFrom: z.string().optional(), offsetTimes: z.number().optional() });
export const pathStep = z.looseObject({ kind: z.enum(['move', 'line', 'curve', 'arc', 'close']), x: measure, y: measure, controls: z.array(measure), clockwise: z.boolean().optional(), shade: z.boolean().optional() });
export const path = z.looseObject({ steps: z.array(pathStep) });

const values = z.record(z.string(), z.unknown());
export const seen = z.looseObject({ definition: z.string(), label: z.string().optional(), logo: z.string().optional(), properties: values.optional() });
export const reference = z.looseObject({ canvasId: z.string(), shapeId: z.string(), lastSeen: seen.optional() });

/** A shape, and a line (which is a shape with ends and bends). Whether a line's ends make sense is a rule, not a schema. */
export const shape = z.looseObject({
  id: z.string(), definition: z.string(), location: point, size,
  label: z.string().optional(), parent: z.string().optional(), properties: values.optional(),
  logo: z.string().optional(), reference: reference.optional(), groupId: z.string().optional(),
  start: connection.optional(), startLocation: point.optional(), end: connection.optional(), endLocation: point.optional(),
  bends: z.array(point).optional(), startLabel: z.string().optional(), endLabel: z.string().optional(),
  style: values.optional(), notes: z.string().optional(),
});

export const canvas = z.looseObject({ id: z.string(), formatVersion: z.number(), kind: z.string(), style: values.optional(), shapes: z.array(shape) });

// The schemas and the model's types must agree; these lines stop compiling when they don't.
type Agrees<S, T> = S extends T ? true : never;
const agree: [Agrees<z.infer<typeof point>, Point>, Agrees<z.infer<typeof size>, Size>, Agrees<z.infer<typeof connection>, Connection>,
  Agrees<z.infer<typeof measure>, Measure>, Agrees<z.infer<typeof path>, Path>, Agrees<z.infer<typeof reference>, Reference>,
  Agrees<z.infer<typeof shape>, Shape>, Agrees<z.infer<typeof canvas>, Canvas>] = [true, true, true, true, true, true, true, true];
void agree;

/**
 * The first problem a schema found, as a sentence for a person: `shape "Orders": size.width must be a number`.
 * `name` turns the start of the path into words (the file names shapes by their id).
 */
export function problem(error: z.ZodError, name: (path: PropertyKey[]) => { where: string; rest: PropertyKey[] } = path => ({ where: '', rest: path })): string {
  const issue = error.issues[0];
  const { where, rest } = name(issue.path);
  const field = rest.map(String).join('.');
  const what = issue.code === 'invalid_type'
    ? (/received undefined/.test(issue.message) ? 'is missing' : `must be ${called(issue.expected)}`)
    : issue.code === 'invalid_value' ? `must be one of ${issue.values.map(String).join(', ')}`
    : issue.message.toLowerCase();
  return [where, [field, what].filter(Boolean).join(' ')].filter(Boolean).join(': ');
}

const called = (type: string) => ({ number: 'a number', string: 'text', boolean: 'yes or no', object: 'a set of named values', array: 'a list' } as Record<string, string>)[type] ?? type;
