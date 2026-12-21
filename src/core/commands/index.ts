/** Every command, by name. A new command is a new definition added to this list. */
import type { Command } from './command';
import { add, insert, move, resize, setParent, reorder, place, remove } from './shapes';
import { setLabel, setNotes, setProperty, setLogo } from './content';
import { group, ungroup } from './groups';
import { setReference, unlink } from './references';
import { connect, setLineEnd, setBends, setEndLabel } from './lines';
import { setStyle, setCanvasStyle } from './style';

const all: Command<any>[] = [add, insert, move, resize, setParent, reorder, place, remove, setLabel, setNotes, setProperty, setLogo, group, ungroup, setReference, unlink, connect, setLineEnd, setBends, setEndLabel, setStyle, setCanvasStyle];

export const commands: Readonly<Record<string, Command<any>>> = Object.fromEntries(all.map(c => [c.name, c]));
