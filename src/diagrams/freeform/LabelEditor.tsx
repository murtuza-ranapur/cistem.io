/**
 * The text box, while one of a shape's texts is typed.
 *
 * It is laid over the text where it is drawn (the element marked `data-text`, read as the browser drew it by
 * ./textMarks.ts) and shows the same letters, while the drawn ones are hidden. A text with no mark is typed over
 * the middle of the shape, or of a line, in the canvas's own letters.
 *
 * It is the canvas screen's one text box, so every kind of canvas types its texts this way.
 */
import { useLayoutEffect, useState } from 'react';
import { isLine, type Point, type Shape } from '../../core/model';
import { useEditor } from '../../store/editor';
import { useDoc } from '../shared';
import type { FreeDoc } from '../../domain/freeform';
import { setText, stopLabel } from './actions';
import { boxesOf, findShape } from './model';
import { routeMiddle } from './route';
import { drawnLine } from './routes';
import { TextBox } from './TextBox';
import { placeOn, textMark, type TextMark, type TextPlace } from './textMarks';
import { useFreeUi } from './ui';

interface View { k: number; x: number; y: number }

/** A text being typed: where its box goes, and the drawn mark it stands in for (none for a plain shape). */
interface Typing { place: TextPlace; mark?: TextMark }

// ---------- a text with no drawn mark ----------

/** How a text with no drawn mark to read is typed: a label in the canvas's own letters. */
const PLAIN = { fontSize: 13, lineHeight: 18, fontWeight: '500', haloWidth: 2.5 };

/** The middle of a shape on the canvas: halfway along a line, or the centre of a box. */
function middleOf(doc: FreeDoc, shape: Shape): Point | null {
  if (isLine(shape)) {
    const line = drawnLine(doc, shape);
    return routeMiddle(line.points, line.run, line.sides);
  }
  const box = boxesOf(doc).get(shape.id);
  if (!box) return null;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Where a text with no mark is typed: centred on the middle of its shape, at the canvas's zoom. */
function plainPlace(doc: FreeDoc, shape: Shape, view: View, canvas: Element | null): TextPlace | null {
  const middle = middleOf(doc, shape);
  if (!middle) return null;
  const zoom = view.k;
  const lineHeight = PLAIN.lineHeight * zoom;
  const fontFamily = canvas ? getComputedStyle(canvas).fontFamily : 'inherit';
  // a label on a line clears the line from its letters
  const halo = isLine(shape) ? { color: 'var(--bg)', width: PLAIN.haloWidth * zoom } : undefined;
  return {
    x: middle.x * zoom + view.x, align: 'center',
    y: middle.y * zoom + view.y, grows: 'both',
    line: lineHeight, content: lineHeight,
    fontSize: PLAIN.fontSize * zoom, fontFamily, fontWeight: PLAIN.fontWeight, fontStyle: 'normal',
    letterSpacing: 0, textTransform: 'none', color: 'var(--fg)', halo,
  };
}

// ---------- the drawn text that is being typed ----------

/**
 * The drawn mark of the text being typed. Its letters are hidden while the box shows them (`data-typing`, see
 * style.css). A shape can be drawn afresh while it is typed (selecting it brings it to the front): the mark is
 * then found and hidden again.
 */
class TypedMark {
  private mark: TextMark | undefined;

  constructor(private readonly shapeId: string, private readonly text: string) {}

  /** The mark as it is on the page now. */
  current(): TextMark | undefined {
    const stillOnThePage = this.mark?.el.isConnected;
    if (!stillOnThePage) {
      this.mark = textMark(this.shapeId, this.text);
      this.mark?.el.setAttribute('data-typing', '');
    }
    return this.mark;
  }

  showLettersAgain(): void {
    this.mark?.el.removeAttribute('data-typing');
  }
}

/**
 * Where the box goes, kept up to date while the text is typed. It is read again on every frame, so the box
 * stays on the text as it moves under it: zoom, pan, an edit, a shape still settling into place.
 */
function useTyping(shape: Shape | undefined, text: string, doc: FreeDoc, view: View): Typing | null {
  const [typing, setTyping] = useState<Typing | null>(null);

  useLayoutEffect(() => {
    if (!shape) {
      setTyping(null);
      return;
    }
    const canvas = document.getElementById('ffSvg');
    const typed = new TypedMark(shape.id, text);

    const readPlace = (): TextPlace | null => {
      const mark = typed.current();
      const stage = canvas?.parentElement?.getBoundingClientRect();
      const onTheDrawnText = mark && stage ? placeOn(mark, stage) : null;
      return onTheDrawnText ?? plainPlace(doc, shape, view, canvas);
    };

    let lastPlace = '';
    let frame = 0;
    const keepUp = () => {
      const place = readPlace();
      const asText = JSON.stringify(place);
      if (asText !== lastPlace) {
        lastPlace = asText;
        setTyping(place ? { place, mark: typed.current() } : null);
      }
      frame = requestAnimationFrame(keepUp);
    };
    keepUp();

    return () => {
      cancelAnimationFrame(frame);
      typed.showLettersAgain();
    };
  }, [shape, text, doc, view.k, view.x, view.y]);

  return typing;
}

// ---------- the editor ----------

/** What the text says now: the shape's label, or the property the text shows. */
function valueOf(shape: Shape, text: string): string {
  if (text === 'label') return shape.label ?? '';
  return String(shape.properties?.[text] ?? '');
}

export function LabelEditor() {
  const shapeId = useFreeUi(state => state.editing);
  const text = useFreeUi(state => state.editingText);
  const doc = useDoc('freeform');
  const view = useEditor(state => state.view);
  const shape = shapeId ? findShape(doc, shapeId) : undefined;
  const typing = useTyping(shape, text, doc, view);
  if (!shape || !typing) return null;

  const { place, mark } = typing;
  // a shape with no marked text is a plain one: its label may be cleared, and may run over several lines
  const mayBeEmptied = !mark?.required;
  const mayHaveLines = mark ? mark.lines : true;
  const commit = (typed: string) => {
    stopLabel();
    setText(shape.id, text, typed);
  };

  return (
    <TextBox key={shape.id + ':' + text} id="ffEdit" ariaLabel="Label" value={valueOf(shape, text)} place={place}
      allowEmpty={mayBeEmptied} multiline={mayHaveLines} list={mark?.list} onCommit={commit} onCancel={stopLabel} />
  );
}
