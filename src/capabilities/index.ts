/**
 * The capabilities: every type a property can have, by name. This is the mapping from a type's name to what
 * it can do. Here that is only the plain part the core needs (the schema a value must fit); each one gains its
 * editor when the app starts using them. A new type is a new file here, added to this list.
 */
import type { Capabilities } from '../core/properties';
import { text } from './text';
import { number } from './number';
import { yesNo } from './yes-no';
import { markdown } from './markdown';
import { json } from './json';
import { image } from './image';

export const capabilities: Capabilities = Object.fromEntries([text, number, yesNo, markdown, json, image].map(c => [c.type, c]));
