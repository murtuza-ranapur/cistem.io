# How input works

A map for finding your way round the pointer and touch code, written for someone who reads backend code more often than front end.

## The idea, in backend terms

| Backend | Here |
|---|---|
| A request arrives on some transport (REST, Kafka) | A pointer event arrives from some device (mouse, finger) |
| A controller per transport turns it into a command | A set of **rules** per device turns it into an **intent**: a click, a drag, a long press |
| The service handles the command and doesn't know the transport | The **canvas** handles the intent and doesn't know the device |

A canvas never asks "am I on a phone?". If a finger behaves wrongly, look in `touch.ts`. If a mouse does, look in `mouse.ts`. If the wrong thing happens once the gesture is recognised, look in the canvas.

## Where things are

```
src/input/              shared by every canvas
  intents.ts              the interface a canvas implements, and the Drag interface
  mouse.ts                the rules for a mouse
  touch.ts                the rules for a finger
src/ui/Surface.tsx      the <svg> every canvas draws in: it feeds pointer events to the rules,
                        and moves and zooms the view itself (wheel, two fingers)
src/diagrams/freeform/
  intents.ts              what a press landed on, how a click selects, which drag starts there
  drags.ts                one small Drag per thing that can be dragged
```

## The interface

A canvas answers three questions (`Intents` in `src/input/intents.ts`):

| Method | Question |
|---|---|
| `hit(press)` | What is under this press: a handle, an item, or nothing? Is the item selected? |
| `pick(press, hit)` | Select it, as a click does. |
| `drag(press, hit)` | Give me the drag that starts here, or `null` if nothing can be dragged. |

A `Drag` is `start()`, `move(to)`, `end(at)` and an optional `click()` for when the pointer never moved. Moving the view is itself a `Drag` (`pan` in `intents.ts`), which is why "drag the view instead" is a one-line fallback.

## The rules

**Mouse** (`mouse.ts`)
- Press an item: it is selected at once, and dragging moves it.
- Drag empty canvas: the view moves. With Shift: a selection box.
- Press and hold empty canvas, then drag: a selection box.

**Finger** (`touch.ts`)
- Tap: select.
- Drag something selected, or one of its handles: it moves.
- Drag anything else: the view moves, even when the finger started on a shape.
- Press and hold a shape: it is selected and picked up.
- Press and hold empty canvas, then drag: a selection box.
- A finger landing just beside a handle is taken to mean the handle.
- Nothing is a drag until the finger has travelled 8 pixels.

**Two fingers** always move and zoom the view. That is in `Surface.tsx`, and it cancels whatever one finger was doing.

## Adding things

- **Something new to drag** on the free-form canvas: write a function in `drags.ts` that returns a `Drag`, and return it from `drag()` in `freeform/intents.ts`.
- **A new gesture** for every canvas (say, double-tap to zoom): add it to the rules in `src/input`. No canvas changes.
- **A canvas that still handles raw pointer events** (system, sequence and class do, for now): pass `intents` to `Surface` in place of the `onPointer…` handlers.

## Tests

`features/app/touch.feature` has one scenario per finger rule, run with real touch events on a phone-sized screen. The mouse rules are covered by every other feature in `features/app`.

# How the phone layout works

The same components are used at every width. A narrow screen (700 px or less) only changes where they sit and which of them show.

```
src/ui/narrow.css   everything that differs on a narrow screen, in one media query
src/ui/narrow.ts    the same width for the rare case code must ask (isNarrow)
```

- To change how something looks on a phone, edit `narrow.css`. No other stylesheet has phone rules for the top bar.
- The header renders the same buttons at every width. `narrow.css` hides most of them, and the "more" button (hidden on a wide screen) offers the same commands as a menu.
- The title is an input on a wide screen and a button on a narrow one. Both are rendered; CSS shows one.
- `isNarrow()` is used once: the shapes palette starts closed the first time on a narrow screen.

Tests: `features/app/phone-top-bar.feature`.
