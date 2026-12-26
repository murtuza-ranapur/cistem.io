/**
 * Where a sequence is drawn. Nothing here is stored: a sequence keeps the order of its steps, and this works out
 * the rest from it, with the same layout the sequence has always had (layoutSeq in src/domain/seq.ts).
 *
 *   - a participant: the box of its head, at the top of its column
 *   - a message: a level line from one lifeline to the other (to itself: out, down and back)
 *   - a note: its box over (or beside) its lifelines
 *   - a block: its box round everything it holds; a branch: the part of the block from its "else" down
 */
import { oncePerObject } from '../../lib/remember';
import type { Box, Point } from '../../core/model';
import type { Arranged } from '../../core/kind';
import { layoutSeq, noteBox, SEQ } from '../../domain/seq';
import type { SequenceCanvas } from './convert';
import { seqOf } from './merge';

/** How far a message to itself reaches out to the right, and how far down it comes back. */
const SELF = { out: 40, down: 22 };

const arrangedOnce = oncePerObject(arrangeAfresh);
export function arrange(canvas: SequenceCanvas): Arranged {
  return arrangedOnce(canvas);
}

function arrangeAfresh(canvas: SequenceCanvas): Arranged {
  const doc = seqOf(canvas), geo = layoutSeq(doc);
  const boxes = new Map<string, Box>(), lines = new Map<string, Point[]>();
  for (const c of geo.cols) boxes.set(c.id, { x: c.x - c.w / 2, y: SEQ.top, width: c.w, height: SEQ.headH });
  doc.rows.forEach((r, i) => {
    const at = geo.rows[i];
    if (r.t === 'msg') {
      const from = geo.colX[r.from], to = geo.colX[r.to];
      if (from === undefined || to === undefined) return;
      lines.set(r.id, r.from === r.to
        ? [{ x: from, y: at.ay }, { x: from + SELF.out, y: at.ay }, { x: from + SELF.out, y: at.ay + SELF.down }, { x: from, y: at.ay + SELF.down }]
        : [{ x: from, y: at.ay }, { x: to, y: at.ay }]);
    } else if (r.t === 'note') {
      const b = noteBox(r, geo);
      // the note's paper starts 6 below its row's top and stops 2 above its bottom
      if (b) boxes.set(r.id, { x: b.x1, y: at.y + 6, width: b.w, height: at.h - 8 });
    }
  });
  for (const b of geo.blocks) {
    boxes.set(b.id, { x: b.x1, y: b.y1, width: b.x2 - b.x1, height: b.y2 - b.y1 });
    // each branch runs from its "else" to the next one, or to the end of the block
    b.elses.forEach((e, k) => boxes.set(e.id, { x: b.x1, y: e.y, width: b.x2 - b.x1, height: (b.elses[k + 1]?.y ?? b.y2) - e.y }));
  }
  const result: Arranged = { boxes, lines, size: { width: geo.width, height: geo.height } };
  return result;
}
