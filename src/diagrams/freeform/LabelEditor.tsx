/**
 * Typing one of a shape's texts where it is drawn.
 *
 * The editor is laid over the text (the element marked `data-text`, read as the browser drew it by
 * ./textMarks.ts) and shows the same letters, while the drawn ones are hidden. A text with no mark is typed over
 * the middle of the shape, or of a line, in the canvas's own letters.
 *
 * Which editor it is comes from the text's type: a property's type brings its own (markdown is typed formatted);
 * anything else, and a shape's label, is typed in the plain text box.
 *
 * It is the canvas screen's one place to type, so every kind of canvas types its texts this way.
 */
import { useEffect, useMemo } from 'react';
import { inPlaceEditors } from '../../capabilities/editors';
import { isLine, type Point, type Shape } from '../../core/model';
import type { FreeDoc } from '../../domain/freeform';
import { catalogueFor } from '../../kinds';
import { useReadEveryFrame } from '../../lib/everyFrame';
import { useEditor } from '../../store/editor';
import { useDoc } from '../shared';
import { setText, stopLabel } from './actions';
import { boxesOf, findShape } from './model';
import { routeMiddle } from './route';
import { drawnLine } from './routes';
import { TextBox } from './TextBox';
import { placeOn, textMark, type TextMark, type TextPlace } from './textMarks';
import { useFreeUi } from './ui';

interface View { k: number; x: number; y: number }

/** A text being typed: where its editor goes, and the drawn mark it stands in for (none for a plain shape). */
interface Typing { place: TextPlace; mark?: TextMark }

// ---------- a text with no drawn mark ----------

/** How a text with no drawn mark to read is typed: a label in the canvas's own letters. */
const PLAIN = { fontSize: 13, lineHeight: 18, fontWeight: '500', haloWidth: 2.5 };

const centreOf = (box: { x: number; y: number; width: number; height: number }): Point =>
  ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/** The middle of a shape on the canvas: halfway along a line, or the centre of a box. */
function middleOf(doc: FreeDoc, shape: Shape): Point | null {
  if (isLine(shape)) {
    const line = drawnLine(doc, shape);
    return routeMiddle(line.points, line.run, line.sides);
  }
  const box = boxesOf(doc).get(shape.id);
  return box ? centreOf(box) : null;
}

/** A point on the canvas, as a point on the screen. */
const onScreen = (point: Point, view: View): Point => ({ x: point.x * view.k + view.x, y: point.y * view.k + view.y });

/** Where a text with no mark is typed: centred on the middle of its shape, at the canvas's zoom. */
function plainPlace(doc: FreeDoc, shape: Shape, view: View, canvas: Element | null): TextPlace | null {
  const middle = middleOf(doc, shape);
  if (!middle) return null;
  const at = onScreen(middle, view);
  const zoom = view.k;
  const lineHeight = PLAIN.lineHeight * zoom;
  return {
    x: at.x, align: 'center',
    y: at.y, grows: 'both',
    line: lineHeight, content: lineHeight,
    fontSize: PLAIN.fontSize * zoom, fontWeight: PLAIN.fontWeight, fontStyle: 'normal',
    fontFamily: canvas ? getComputedStyle(canvas).fontFamily : 'inherit',
    letterSpacing: 0, textTransform: 'none', color: 'var(--fg)',
    // a label on a line clears the line from its letters
    halo: isLine(shape) ? { color: 'var(--bg)', width: PLAIN.haloWidth * zoom } : undefined,
  };
}

// ---------- the drawn text that is being typed ----------

/**
 * The drawn mark of the text being typed. Its letters are hidden while the editor shows them (`data-typing`, see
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

/** The drawn mark of a text for as long as it is typed; its letters come back when typing ends. */
function useTypedMark(shapeId: string, text: string): TypedMark {
  const typed = useMemo(() => new TypedMark(shapeId, text), [shapeId, text]);
  useEffect(() => () => typed.showLettersAgain(), [typed]);
  return typed;
}

/** Two readings are the same when the text is in the same place and looks the same. */
const samePlace = (typing: Typing | null) => JSON.stringify(typing?.place ?? null);

/**
 * Where the editor goes: on the drawn text, else over the middle of the shape. It is read again on every frame,
 * so the editor stays on the text as it moves under it (zoom, pan, an edit, a shape still settling into place).
 */
function useTyping(shape: Shape, text: string, doc: FreeDoc, view: View): Typing | null {
  const typed = useTypedMark(shape.id, text);

  return useReadEveryFrame((): Typing | null => {
    const canvas = document.getElementById('ffSvg');
    const stage = canvas?.parentElement?.getBoundingClientRect();
    const mark = typed.current();
    const place = (mark && stage && placeOn(mark, stage)) || plainPlace(doc, shape, view, canvas);
    return place ? { place, mark } : null;
  }, samePlace);
}

// ---------- what is typed ----------

/** What the text says now: the shape's label, or the property the text shows. */
const valueOf = (shape: Shape, text: string): string =>
  (text === 'label' ? shape.label ?? '' : String(shape.properties?.[text] ?? ''));

/** The type of the property a text shows; a label has none. */
function typeOf(doc: FreeDoc, shape: Shape, text: string): string | undefined {
  const properties = catalogueFor(doc).definitions[shape.definition]?.properties ?? [];
  return properties.find(property => property.name === text)?.type;
}

// ---------- the editor ----------

function Editor({ shape, text }: { shape: Shape; text: string }) {
  const doc = useDoc('freeform');
  const view = useEditor(state => state.view);
  const typing = useTyping(shape, text, doc, view);
  if (!typing) return null;

  const { place, mark } = typing;
  const save = (typed: string) => setText(shape.id, text, typed);

  // a type that brings its own editor is typed in it, and saved as it is typed
  const OfItsType = inPlaceEditors[typeOf(doc, shape, text) ?? ''];
  if (OfItsType) return <OfItsType value={valueOf(shape, text)} place={place} ground={mark?.ground} onChange={save} onDone={stopLabel} />;

  // a shape with no marked text is a plain one: its label may be cleared, and may run over several lines
  const mayBeEmptied = !mark?.required;
  const mayHaveLines = mark ? mark.lines : true;
  const saveAndStop = (typed: string) => {
    stopLabel();
    save(typed);
  };
  return (
    <TextBox id="ffEdit" ariaLabel="Label" value={valueOf(shape, text)} place={place}
      allowEmpty={mayBeEmptied} multiline={mayHaveLines} list={mark?.list} onCommit={saveAndStop} onCancel={stopLabel} />
  );
}

export function LabelEditor() {
  const shapeId = useFreeUi(state => state.editing);
  const text = useFreeUi(state => state.editingText);
  const doc = useDoc('freeform');
  const shape = shapeId ? findShape(doc, shapeId) : undefined;
  if (!shape) return null;
  return <Editor key={shape.id + ':' + text} shape={shape} text={text} />;
}
