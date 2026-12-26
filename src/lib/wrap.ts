/**
 * Laying pieces of text out in lines.
 *
 * It knows nothing of letters or fonts: it is told how wide a piece is, which pieces are spaces, and how to cut a
 * piece that is wider than a whole line. So it wraps plain words, styled runs, or anything else that has a width.
 */

export interface Wrapping<Piece> {
  /** How wide a line may be. */
  room: number;
  /** How much of each line is taken before its first piece (an indent). */
  startAt?: number;
  widthOf: (piece: Piece) => number;
  isSpace: (piece: Piece) => boolean;
  /** The start of a piece that fits in `room` and the rest of it; null when it cannot be cut any shorter. */
  cutToFit: (piece: Piece, room: number) => { head: Piece; tail: Piece } | null;
}

/**
 * The pieces in lines no wider than the room. A piece goes on the next line when this one has no room for it; a
 * space is never the first thing on a line; a piece wider than a whole line is cut.
 */
export function wrapPieces<Piece>(pieces: Piece[], { room, startAt = 0, widthOf, isSpace, cutToFit }: Wrapping<Piece>): Piece[][] {
  const lines: Piece[][] = [[]];
  let used = startAt;

  const lineIsEmpty = () => used <= startAt;
  const fits = (piece: Piece) => used + widthOf(piece) <= room;
  const put = (piece: Piece) => {
    lines[lines.length - 1].push(piece);
    used += widthOf(piece);
  };
  const startNewLine = () => {
    lines.push([]);
    used = startAt;
  };
  const putCuttingWhereItMust = (piece: Piece) => {
    let rest = piece;
    while (!fits(rest)) {
      const cut = cutToFit(rest, room - used);
      if (!cut) break;
      put(cut.head);
      startNewLine();
      rest = cut.tail;
    }
    put(rest);
  };

  for (const piece of pieces) {
    if (isSpace(piece)) {
      if (!lineIsEmpty() && fits(piece)) put(piece);
      continue;
    }
    if (!fits(piece) && !lineIsEmpty()) startNewLine();
    putCuttingWhereItMust(piece);
  }
  return lines.filter(line => line.length > 0);
}
