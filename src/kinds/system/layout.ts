/**
 * Laying a system out, with its cards the size the system kind draws them: where its environments are, and where
 * Organise puts everything. The working out is in src/domain (frames.ts, layout.ts), which knows nothing of what
 * a card says; here it is told how tall each card is.
 */
import { computeFrames as framesFor } from '../../domain/frames';
import { layeredLayout as laidOut } from '../../domain/layout';
import type { Doc, Frame } from '../../domain/model';
import { nodeHeight } from './cardSize';

/** Every environment's frame. `pinned`: positions to use in place of the components' own (while they are dragged). */
export const computeFrames = (doc: Doc, pinned?: Record<string, { x: number; y: number }> | null): Record<string, Frame> => framesFor(doc, nodeHeight, pinned);
/** Where Organise puts every component and environment. */
export const layeredLayout = (doc: Doc) => laidOut(doc, nodeHeight);
