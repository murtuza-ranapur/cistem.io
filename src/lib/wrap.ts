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
  /**
   * How wide some pieces are side by side, where that is not the sum of their widths (text measured by the
   * browser and rounded: a whole line is measured as one). Left out, a line is as wide as its pieces added up.
   */
  widthOfLine?: (pieces: Piece[]) => number;
  isSpace: (piece: Piece) => boolean;
  /** The start of a piece that fits in `room` and the rest of it; null when it cannot be cut any shorter. */
  cutToFit: (piece: Piece, room: number) => { head: Piece; tail: Piece } | null;
}

/**
 * The pieces in lines no wider than the room. A piece goes on the next line when this one has no room for it; a
 * space is never the first thing on a line; a piece wider than a whole line is cut.
 */
export function wrapPieces<Piece>(pieces: Piece[], { room, startAt = 0, widthOf, widthOfLine, isSpace, cutToFit }: Wrapping<Piece>): Piece[][] {
  const lines: Piece[][] = [[]];
  const line = () => lines[lines.length - 1];
  const widthOfPieces = widthOfLine ?? ((together: Piece[]) => together.reduce((width, piece) => width + widthOf(piece), 0));

  /** How much of the line is used, kept as pieces are put so that it is not added up again each time. */
  let used = startAt;
  const usedWith = (piece: Piece) => (widthOfLine ? startAt + widthOfPieces([...line(), piece]) : used + widthOf(piece));

  const lineIsEmpty = () => line().length === 0;
  const fits = (piece: Piece) => usedWith(piece) <= room;
  const put = (piece: Piece) => {
    used = usedWith(piece);
    line().push(piece);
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
  return lines.filter(piecesOfLine => piecesOfLine.length > 0);
}

/** Text as its words and the single spaces between them. */
function wordsAndSpaces(text: string): string[] {
  const pieces = text.split(/(\s+)/).filter(piece => piece !== '');
  return pieces.map(piece => (piece.trim() === '' ? ' ' : piece));
}

/**
 * Plain text in lines no wider than the room, broken between words. A word is never cut: one wider than a whole
 * line has a line to itself. `widthOf` says how wide some text is (measured, reckoned, or counted in characters);
 * it is asked about a whole line at a time.
 */
export function wrapWords(text: string, room: number, widthOf: (text: string) => number): string[] {
  const lines = wrapPieces(wordsAndSpaces(text), {
    room, widthOf,
    // a line is measured as one piece of text: a measure that rounds would add its rounding up word by word
    widthOfLine: pieces => widthOf(pieces.join('')),
    isSpace: piece => piece === ' ',
    cutToFit: () => null,
  });
  return lines.map(line => line.join('').trimEnd());
}

/** At most `limit` lines; when there were more, `endLastLine` says what the last one that is kept becomes. */
export function atMostLines(lines: string[], limit: number, endLastLine: (line: string) => string): string[] {
  if (lines.length <= limit) return lines;
  const kept = lines.slice(0, limit);
  return [...kept.slice(0, -1), endLastLine(kept[limit - 1])];
}
