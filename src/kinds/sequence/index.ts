/**
 * The sequence kind of canvas: participants, and messages between them in order.
 *
 * A sequence stores order, not positions. The order is the canvas's own list of shapes; where a participant or a
 * message is drawn is worked out from it. A block (alt, opt, loop, par) is a container: what is inside it has the
 * block as its parent, and each "else" is a branch inside the block that holds what follows it.
 */
import { remove, setProperty } from '../../core/edits';
import type { Edit } from '../../core/commands/command';
import { HEAD_MAX, HEAD_MIN, slugId } from '../../domain/seq';
import { isLine, type Definitions, type PropertyDefinition, type Shape, type ShapeDefinition } from '../../core/model';
import { catalogueOf, type CanvasKind } from '../../core/kind';
import type { Catalogue } from '../../core/properties';
import { capabilities } from '../../capabilities';
import { styles } from '../../styles';
import { arrow, frame, plainShapes, rectangle, sticky } from '../../shapes/plain';
import { common, ends, fill, run } from '../../styles/fields';

const property = (name: string, type: string, defaultValue?: unknown): PropertyDefinition => ({ name, type, many: false, fields: [], ...(defaultValue !== undefined && { defaultValue }) });

/** Someone or something that takes part: its head at the top, its lifeline below. */
export const participant: ShapeDefinition = {
  ...rectangle, id: 'participant', version: 1, name: 'Participant', about: 'Who takes part: a head, and a lifeline below it', aliases: ['lifeline', 'actor', 'service'],
  canHaveLogo: true, properties: [property('type', 'text'), property('ref', 'text')], style: { ...common, ...fill },
};
/** One participant telling another something: a call, a reply, or a message it doesn't wait for. */
export const message: ShapeDefinition = {
  ...arrow, id: 'message', version: 1, connection: true, name: 'Message', about: 'A call, a reply or an async message between two participants', aliases: ['call', 'reply', 'arrow'],
  properties: [property('kind', 'text', 'sync')], style: { ...common, ...ends, ...run },
};
/** alt, opt, loop or par: a box round the messages it holds. */
export const block: ShapeDefinition = {
  ...frame, id: 'block', version: 1, name: 'Block', about: 'alt, opt, loop or par: a box round some messages', aliases: ['alt', 'opt', 'loop', 'par', 'if'],
  connectable: false, properties: [property('kind', 'text', 'alt'), property('guard', 'text', '')],
};
/** An "else" of a block: holds what comes after it, up to the next else or the end of the block. */
export const branch: ShapeDefinition = {
  ...frame, id: 'branch', version: 1, name: 'Branch', about: 'An else inside a block', aliases: ['else'],
  connectable: false, properties: [property('guard', 'text', '')],
};
/** A note that sits in the order of things, over one or more lifelines. (A sticky note sits anywhere.) */
export const rowNote: ShapeDefinition = {
  ...sticky, id: 'row-note', version: 1, name: 'Note in the sequence', about: 'A note at one step, over one or more lifelines', aliases: ['note over'],
  properties: [property('text', 'markdown', ''), { ...property('over', 'text'), many: true }, property('pos', 'text')],
};

export const sequenceShapes: ShapeDefinition[] = [participant, message, block, branch, rowNote];
export const sequenceBlueprints: Definitions = Object.fromEntries([...plainShapes, ...sequenceShapes].map(d => [d.id, d]));

/** What a shape is in a sequence: it stands in a column, or it takes a step in the order. */
export type SequenceBehaviour = { column: true } | { step: true } | { holds: true };

export const sequence: CanvasKind<SequenceBehaviour> = {
  id: 'sequence',
  name: 'Sequence',
  categories: [
    // offered by the sequence screen's own palette (a lifeline, a kind of message, a note, a block)
    { name: 'Sequence', definitions: ['participant', 'message', 'row-note', 'block'], hidden: true },
    { name: 'Inside a block', definitions: ['branch'], hidden: true },
    { name: 'Shapes', definitions: ['frame', 'text', 'arrow'] },
    { name: 'Notes', definitions: ['sticky'], hidden: true },
  ],
  adapters: [
    // a sequence keeps an order, not positions: where each of these is drawn follows from it
    // a line drawn out of a lifeline's head is one participant telling another something
    { of: 'participant', joinsWith: 'message', joinsFrom: ['left', 'right'], behaviour: { column: true }, handling: { move: 'order', resize: 'width', width: { min: HEAD_MIN, max: HEAD_MAX, centred: true } } },
    { of: 'message', behaviour: { step: true }, handling: { move: 'order' } },
    { of: 'row-note', behaviour: { step: true }, handling: { move: 'order', resize: 'none' } },
    { of: 'block', behaviour: { holds: true }, handling: { move: 'order', resize: 'none' } },
    { of: 'branch', behaviour: { holds: true }, handling: { move: 'order', resize: 'none' } },
  ],
  onDelete(canvas, ids) {
    const going = new Set(ids), edits: Edit[] = [];
    for (const s of canvas.shapes) {
      if (going.has(s.id)) continue;
      // a branch ("else") is part of its block: it goes with it, and what was in it stays where the block was
      if (s.definition === 'branch' && s.parent && going.has(s.parent)) { edits.push(remove(s.id)); continue; }
      // a note is over lifelines: it stops being over one that is going, and goes when none is left
      const over = s.definition === 'row-note' && Array.isArray(s.properties?.over) ? s.properties.over as string[] : null;
      if (over?.some(o => going.has(o))) { const left = over.filter(o => !going.has(o)); edits.push(left.length ? setProperty(s.id, 'over', left) : remove(s.id)); }
    }
    return edits;
  },
  onPaste(canvas, shapes, ids) {
    // a lifeline's id is what the text of the sequence calls it: a copy of "api" is "api2", not a made-up id
    const taken = new Set(canvas.shapes.map(s => s.id)), named = new Map<string, string>();
    for (const s of shapes) taken.add(s.id);
    for (const s of shapes) if (s.definition === 'participant') { const id = slugId(s.label ?? 'p', taken); taken.add(id); named.set(s.id, id); }
    const now = (id: string) => named.get(id) ?? id;
    const here = new Set([...canvas.shapes.map(s => s.id), ...shapes.map(s => now(s.id))]);
    const out: Shape[] = [];
    for (const s of shapes) {
      const copy: Shape = { ...s, id: now(s.id), ...(s.parent !== undefined && { parent: now(s.parent) }) };
      if (isLine(copy)) for (const which of ['start', 'end'] as const) { const end = copy[which]; if (end) copy[which] = { ...end, shape: now(end.shape) }; }
      // a note is over the copies of the lifelines it was over, else over those lifelines if they are here
      if (copy.definition === 'row-note' && Array.isArray(copy.properties?.over)) {
        const over = (copy.properties.over as string[]).map(o => now(ids.get(o) ?? o)).filter(o => here.has(o));
        if (!over.length) continue;
        copy.properties = { ...copy.properties, over };
      }
      out.push(copy);
    }
    return out;
  },
};
export const sequenceCatalogue: Catalogue = catalogueOf(sequence, sequenceBlueprints, capabilities, styles);
