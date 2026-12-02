/** Every command, by name. A new command is a new definition added to this list. */
import type { Command } from './command';
import { add, move, resize, setParent, reorder, remove } from './shapes';
import { setLabel, setProperty, setLogo } from './content';
import { group, ungroup } from './groups';
import { setReference, unlink } from './references';
import { connect, setLineEnd, setBends } from './lines';
import { setStyle, setCanvasStyle } from './style';

const all: Command<any>[] = [add, move, resize, setParent, reorder, remove, setLabel, setProperty, setLogo, group, ungroup, setReference, unlink, connect, setLineEnd, setBends, setStyle, setCanvasStyle];

export const commands: Readonly<Record<string, Command<any>>> = Object.fromEntries(all.map(c => [c.name, c]));
