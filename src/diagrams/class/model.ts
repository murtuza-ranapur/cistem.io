/** Class-diagram helpers shared by the canvas, panel and actions: colours, labels, geometry, names. */
import { boxSize, type ClassBox, type ClassDoc, type ClassKind } from '../../domain/cls';
import type { Box } from '../../store/viewport';

export const KIND_COLOR: Record<ClassKind, string> = { class: '#2f8a55', abstract: '#2f8a55', interface: '#7c3aed', enum: '#a16207', record: '#2f6fa8' };
export const KIND_LABEL: Record<ClassKind, string> = { class: 'Class', abstract: 'Abstract class', interface: 'Interface', enum: 'Enum', record: 'Record' };
/** The 1–5 keys and the rail, in order. */
export const QUICK: ClassKind[] = ['class', 'interface', 'enum', 'record', 'abstract'];

export const snap = (v: number) => Math.round(v / 8) * 8;
export const isName = (s: string) => /^[A-Za-z_$][\w$]*$/.test(s);

/** A class's box in world coordinates. */
export function rectOf(d: ClassDoc, c: ClassBox): Box {
  const p = d.pos[c.name] ?? { x: 0, y: 0 }, s = boxSize(c);
  return { x: p.x, y: p.y, w: s.w, h: s.h };
}
export const findClass = (d: ClassDoc, name: string) => d.classes.find(c => c.name === name);
export const hasClass = (d: ClassDoc, name: string) => d.classes.some(c => c.name === name);

/** `base`, or `base2`, `base3`… whichever isn't taken. */
export function freeName(taken: (n: string) => boolean, base: string, first = base): string {
  let n = first, i = 2;
  while (taken(n)) n = base + i++;
  return n;
}
/** A copy's name: OrderCopy, OrderCopy2… */
export const copyName = (taken: (n: string) => boolean, name: string) => freeName(taken, name + 'Copy');
