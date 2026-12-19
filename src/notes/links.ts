/** `@` links in notes: what can be linked in the open diagram, and what clicking a link does. */
import { seqOf } from '../kinds/sequence/merge';
import { typeDef } from '../domain/model';
import { editor, selectOne, type SelectionType } from '../store/editor';
import { revealSelection } from '../store/commands';
import { hint } from '../store/ui';
import type { LinkTarget } from './NoteEditor';
import { sysOf } from '../kinds/system/merge';

/** Everything in the open diagram a note can point at. */
export function linkTargets(): LinkTarget[] {
  const { open } = editor();
  switch (open.kind) {
    case 'system': {
      const d = sysOf(open.doc);
      return [
        ...d.nodes.map(n => ({ kind: 'node', id: n.id, name: n.name || n.id, sub: typeDef(n.kind).label })),
        ...d.containers.map(c => ({ kind: 'container', id: c.id, name: c.name || c.id, sub: 'Environment' })),
      ];
    }
    case 'sequence': return seqOf(open.doc).participants.map(p => ({ kind: 'part', id: p.id, name: p.name || p.id, sub: 'Lifeline' }));
    case 'class': return open.doc.shapes.filter(s => s.label).map(s => ({ kind: 'shape', id: s.id, name: s.label!, sub: s.definition === 'class-box' ? String(s.properties?.kind ?? 'class') : 'Shape' }));
    case 'freeform': return open.doc.shapes.filter(s => s.label).map(s => ({ kind: 'shape', id: s.id, name: s.label!, sub: 'Shape' }));
  }
}

const KINDS: Record<string, SelectionType> = { node: 'node', container: 'container', part: 'part', class: 'shape', edge: 'edge', rel: 'shape', shape: 'shape' };

/** Clicking a `@` link selects what it points at (and brings it into view), when it's in this diagram. */
export function openItem(kind: string, id: string) {
  const type = KINDS[kind];
  const exists = type && linkTargets().some(t => t.kind === kind && t.id === id);
  if (!exists) { hint('That item isn\'t in this diagram any more', 2000); return; }
  selectOne(type, id);
  requestAnimationFrame(revealSelection);
}
