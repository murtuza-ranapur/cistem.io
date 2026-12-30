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
- **Something new to press on a kind's own drawing** (a system component, a sequence's lifeline): add it to that kind's view (`src/diagrams/<kind>/view.tsx`): `hit` says what was pressed, `drag` returns its `Drag`.

## Tests

`features/app/touch.feature` has one scenario per finger rule, run with real touch events on a phone-sized screen. The mouse rules are covered by every other feature in `features/app`.

# How the phone layout works

The same components are used at every width. A narrow screen only changes where they sit and which of them show.

**One place decides what "narrow" is.** `src/ui/narrow.ts` holds the width (700 px). While the screen is that narrow it marks the page with `data-narrow`. Stylesheets key off the mark and never mention a width:

```css
.thing { ... }                  /* always */
[data-narrow] .thing { ... }    /* on a narrow screen */
```

To change the breakpoint, change one line in `narrow.ts`.

**One stylesheet beside each component.** To change how something looks on a phone, open the file named after it:

```
src/ui/
  tokens.css       sizes named once: --tap, --float, --chip-h, --bar-h, --over-bar…
  App.css          the shell: what goes where on a narrow screen
  Header.css       the top bar      (Header.tsx)
  Menu.css         pop-up menus     (Menu.tsx)
  BottomBar.css    the bottom bar and its tray (BottomBar.tsx)
  Sheet.css        sheets           (Sheet.tsx, SheetPanel.tsx)
```

They are imported in `src/main.tsx`, in that order, so which rule wins never depends on which component loaded first. A stylesheet uses a token's name, never its number.

The older, wide-screen rules are still in `src/style.css` (940 lines, not split yet).

- The header renders the same buttons at every width. `Header.css` hides most of them on a narrow screen, and the "more" button (hidden on a wide one) offers the same commands as a menu.
- The title is an input on a wide screen and a button on a narrow one. Both are rendered; CSS shows one.
- Components that only exist on a narrow screen (the bottom bar, sheets) are rendered by `useNarrow()`, so their stylesheets need no `[data-narrow]`.

**On a narrow screen the canvas has the whole screen, and everything floats over it:** the title chip and the undo pill at the top, the bottom bar, the verdict and the fit button. Nothing takes a strip.

- Because the canvas runs under them, the view has to know how much of its top and bottom edge is covered. `BottomBar.tsx` measures the floating pieces once and tells it (`setChrome` in `src/store/viewport.ts`); fit to view, "the middle" and revealing a selection all keep clear. A diagram that fits itself (a sequence) asks `clearBox()`.
- The bottom bar is never empty. Beside the + that opens everything, it keeps four things to hand: the keys a diagram pins (`barTools` in its module, optional), filled up with what you add most from its palette. A new kind of diagram gets a full bar with no list written.

Tests: `features/app/phone-top-bar.feature`, `features/app/phone-floating.feature`.

# How actions work

An **action** is one thing that can be done to what is selected, and the edits that do it. In backend terms: the list of commands a client may send for this resource in its current state, with the request body already built.

```
Selection ──▶ Action ──produces──▶ Edit ──▶ Editor.change
```

Actions are worked out, never listed by hand:

```
src/actions/
  action.ts        the Action record, and actionsFor(canvas, selection, catalogue)
  fromStyle.ts     one action per style field the selected shapes take
  fromCommands.ts  one action per command that applies (group, order, delete)
```

- **A new style field** (`src/styles/fields.ts`): one entry, with the group it is shown in. It appears on the bar for every shape that takes it.
- **A new style type** needs one more line: its picture, in `PICTURES` in `src/diagrams/freeform/bar.tsx`.
- **A new command**: one entry in `fromCommands.ts`, saying which selections it applies to.

An action only produces edits. Things that change the screen and not the canvas (open the palette, start typing a label) are **tools**, kept apart, so the list of actions can also be given to Claude or checked on the server.

`src/ui/BottomBar.tsx` (a narrow screen's toolbar) shows whatever actions it is given and knows nothing about shapes. The floating toolbar on a wide screen (`freeform/StyleBar.tsx`) still has its own list; moving it onto actions is a later change.

Tests: `features/core/actions.feature` (the actions themselves, no browser) and `features/app/phone-bottom-bar.feature`.

# How sheets work

On a narrow screen the details panel and the things to add come up from the bottom as sheets.

```
src/ui/Sheet.tsx        the door: fetches the sheet only on a narrow screen
src/ui/SheetPanel.tsx   the sheet itself, on Base UI's drawer (the only use of that library)
```

- A component that is a side panel on a wide screen and a sheet on a narrow one renders `<Sheet>` when `useNarrow()` says so. `Inspector.tsx` and `Palette.tsx` do this; what goes inside is the same either way.
- `rests` are the heights a sheet can rest at. `modal` dims the screen and closes on a tap outside.
- A sheet the canvas is used behind tells the view how much of the canvas it covers (`setBottomInset`), so fitting and revealing a selection keep clear of it.
- Base UI is about 30 KB gzipped. It is a separate file that a wide screen never downloads.

Tests: `features/app/phone-sheets.feature`.

The details sheet and the bottom bar take turns. With something selected, "Details" is the first button on the bar;
while the sheet is up the bar is away (`#bar.away`), and the sheet's head carries duplicate and delete in its place
(`SheetActions` in `src/ui/Inspector.tsx`, which runs the same actions the bar does). Letting go of the selection puts
the sheet away and brings the bar back.

A diagram can have a **lens**: a way of looking at it that switches on and off (`lens` in `src/diagrams/types.ts`; the
system's load model is the only one). A wide screen has its own toolbar button for it. A narrow screen builds the
switch from the lens: the chip above the bottom bar on the left is "Show load" when it is off and the verdict when it
is on, and the top "more" menu has the same switch as a ticked row. A new lens needs no new phone code.

## Menus and the projects list on a phone

A menu (`src/ui/Menu.tsx`) is one list of items whoever opens it. On a wide screen `MenuHost` shows it as a small
pop-up; on a narrow one it shows the same items in a sheet from the bottom. Nothing that calls `openMenu` knows which.

The projects list (`src/ui/Drawer.tsx`) is the same: a panel from the left on a wide screen, a sheet on a narrow one,
opened there by the title chip. As a sheet it closes once a diagram, a project or a set of dots is picked, so only one
sheet is ever in the way. The narrow rules for both are in `src/ui/Drawer.css`.

## Kinds of canvas

### The rule: defaults for every shape, tools on top

Every shape on every canvas gets what the canvas screen does: select, move, resize, delete, copy, group, frames,
rename, attaching lines. A kind says how its shapes look and what they allow, and adds tools of its own (a gesture
on a part it draws, a shortcut, a palette entry, a whole-diagram tool). **A kind never takes a default away.** A
behaviour added to the screen is then there on every canvas, which is the point of having one screen.

`features/app/every-kind.feature` holds this: each default, run once per kind. A kind that cannot do one yet is
listed there under `@todo` (run those with `bun run test:todo`): that list is the work left, and it only gets
shorter. Every kind passes every row: there are none left.

What a kind says about its shapes, so that the screen can handle them:

- **A layer draws them** (`KindView.Layer`, `draws`) when one shape at a time will not do. Each part it draws
  carries its shape's id (`data-shape`), which is how the screen knows what was pressed. Only the drawing is the
  layer's.
- **Where they are drawn** (`CanvasKind.arrange`): a system card is as big as what it shows, an environment as
  what is inside it.
- **How they may be handled** (`Adapter.handling`): `resize` both ways, `width` only (two handles, with the least
  and most it may be), or `none`; `move` freely, or by `order`. A shape placed by its order is not moved to a
  place: where the screen would move it, it asks the kind's view to change the order (`KindView.reorder`). That
  is a kind saying what a default means for its shapes, not taking the default away: the screen has already
  selected the shape, and everything else about it is the screen's.
- **What else a delete changes** (`CanvasKind.onDelete`, edits made first): on a sequence, a block's branches go
  with it, and a note stops being over a lifeline that is gone.
- **Which of its lines are connections** (`ShapeDefinition.connection`): a call, a relation, a message cannot have
  a loose end, so Delete takes it with either of the shapes it joins.
- **Which line is drawn out of a shape** (`Adapter.joinsWith`): a component is joined with a call, not with the
  plain arrow a system canvas also has, and a lifeline with a message. Without it, the first line the kind
  offers. The line can be let go on a shape joined with the same line (a call runs from a component to a
  component). A line that is a `connection` is not left with a loose end: let go on empty canvas, nothing is
  drawn. `Adapter.joinsFrom` says which sides have a dot when it is not all four (a lifeline's head: left and
  right). A rule of the kind refuses a join it does not allow (`oneCall`: one call from one component to another).
- **What a paste changes** (`CanvasKind.onPaste`, on the copies before they are put in): a copy of a class gets
  a name no other class has (`OrderCopy`); a copy of a lifeline gets an id the sequence's text can call it by
  (`api2`), and a copied note is over the copies of its lifelines.
- **Its tools** (`KindView.hit`/`pick`/`drag` on the parts of its drawing that are its own, `doubleTap`, its
  keys, its palette): additions. A system's are in `src/diagrams/system/view.tsx`: the arrow that opens a
  card's detail, double-click a handle to reset its width.

A sequence's tools are in `src/diagrams/sequence/view.tsx`: drag from a lifeline to draw a message, the arrows
over a selected head, a note's edges (drag to span lifelines); and its keys
(the arrows change the order).

**Copy and paste are the screen's** (`src/core/clipboard.ts`, `paste` in `src/diagrams/freeform/actions.ts`,
`features/core/copying.feature`). What is copied is a piece of the canvas as it is saved: the shapes selected,
whole, what is inside a selected container, and the lines between them. Pasting gives each copy a new id, points
the copies at each other, leaves out what this kind of canvas does not have, and puts them in as one edit
(`insert`): at the pointer when it is over the canvas, else a little down and right; where the kind keeps an
order, after what is selected. ⌘D is a copy pasted beside the original. A kind adds only `onPaste`, and tools: a
sequence and a class canvas copy their text with T (and from the Code tab), and still take pasted sequence text,
code or Mermaid, and a system a pasted system file, when what is pasted is not shapes.

**The dots a line is drawn from are the screen's** (`Ports` in `src/diagrams/freeform/ShapeView.tsx`, `drawFrom`
in `drags.ts`), on every shape that can be joined, whichever layer draws it: on the shape under the pointer and on
the selected one, a little outside each side so they are clear of the resize handles (further out, and bigger,
under a finger). The drag shows a straight dashed line and lights up the shape it would join; the kind routes and
draws the line once it is made. A system card and a lifeline's head have no dots of their own.

**Typing a shape's text is the screen's** (`src/diagrams/freeform/textMarks.ts`, `LabelEditor` in `Canvas.tsx`).
Whatever draws a shape marks each text that can be typed into with `data-text`: `"label"`, or the name of the
property the text shows. The one text box is laid over the marked element and has no edges of its own: it reads
the drawn letters (`placeOn`: their box without any halo, the zoom, typeface, size, weight, spacing, colour, line
height and the point they are set from) and shows the same letters in the same place, while the drawn ones are
hidden (`data-typing`). So typing a text looks like the text, on every canvas, and no layout number is repeated.
The box is as wide as what is typed and stays set from the text's point (its left, middle or right); it is read
again on every frame, so it stays on a shape that is still moving. Under a finger it is drawn at 16px and scaled
down, so a phone does not zoom in on it. Double-click a text, or press Enter on a shape for its first one (its
name); all of it is selected, so typing replaces it and a click in it places the caret. `data-text-required` keeps an emptied name, `data-text-lines` lets
it run over several lines, `data-text-list` names a list of suggestions; `data-text-wrap`, `data-text-line` and
`data-text-grows` say the width it wraps at, its line height, and which way its block grows, where the drawn
text alone cannot tell. A plain shape's label and a line's label are marked too (empty ones as well, so a new
shape is typed where its label will be). A shape with no marked text has its label typed over its middle.
The shape itself takes the new text when typing ends: a box that fits its name grows then, not as it is typed. A class name; a component's name, an environment's
name and a connection's label; a lifeline's name, a message's label, a note's text and a block's condition are
marked, and a kind writes no code to place a text box. A text that is empty is still marked (a block with no
condition draws an empty one), so the box has a place to open. What a kind keeps is what typing a label *does*
when that is more than setting it (`relabel`): a class is renamed wherever it is used, and a lifeline still on
its placeholder id takes an id from its first name.

**Left to do.** Each of these is still a kind's own in place of the default, because the default cannot do it
yet. The way out is to make the default able, then drop the kind's:

- *The style bar* is off for a kind's drawn parts: its layer does not read those styles; the kind's panel sets
  colour and border.
- *Bring to front and send to back* change nothing for a kind's drawn parts: the layer draws in its own order.
- *Editing through the core commands.* The system's and the sequence's own tools still change the diagram through
  their view of it (`edit`, `changeSeq`) and write the result back; the defaults use the core's edits.


A canvas names its kind (`kind: "freeform"`) the way a shape names its kind of shape. A kind of canvas
(`src/core/kind.ts`, `CanvasKind`) is data: the shapes it accepts, grouped under the headings of its palette, and an
optional **adapter** per shape. Think of the shape's definition as a base class you may not edit, and the adapter as
the kind's own configuration for it:

- it may add properties, give an existing property a different default, and change how the shape looks or what it allows;
- it may not remove a property or change its type. If a kind needs that, it is a new shape;
- it may carry `behaviour`: what the kind needs from the shape to take part (on a system canvas, how it carries
  load). A listed shape with no behaviour is decoration there, like a sticky note.

`catalogueOf(kind, definitions, …)` lays the adapters over the definitions and returns the catalogue the editor
checks a canvas against, so the editor refuses a shape the kind does not list without knowing any kind by name.
The kinds themselves are in `src/kinds`, one file each, and `src/kinds/index.ts` is the only place that lists them.
Free-form (`src/kinds/freeform.ts`) lists every plain shape and has no adapters.

To make a shape work on another kind of canvas: add one adapter to that kind. The shape's own file does not change.

Format 4 of a saved canvas added `kind`; an older file opens as free-form (`migrations` in `src/core/file.ts`).
The same format gave every shape optional `notes`, and a line a label at each end (`startLabel`, `endLabel`).

### The palette comes from the kind

The free-form palette (`src/diagrams/freeform/Rail.tsx`) is made from its kind: one heading per category, one tile
per shape listed. What a tile says (`name`, `about`, `aliases`), its picture (`icon`, or the outline drawn small) and
how big a new one is (`size`) are on the shape's definition. So **a new shape is two edits**: its definition in
`src/shapes`, and its id in a category of the kinds that offer it. A category marked `hidden` is accepted on the
canvas but has no tile (a sticky note has its own tool).

### Writing a plain shape

A plain shape is data: `plain(id, name, outline, what it says differently)` in `src/shapes/define.ts`. The shapes
are in a file each by what they are for: `plain.ts` (boxes), `flowchart.ts`, `things.ts` (a person, a cloud, a
server), `marks.ts` (a callout, a brace) and `geometry.ts`. The words an outline is written in are in
`src/shapes/outline.ts`:

- `polygon([x, y], …)` is a closed piece with straight sides; `stroke([x, y], …)` is a line drawn on the shape
  that closes nothing (a file's fold, a server's lights). Only the first piece of an outline is filled, so a
  shape that should be filled as one thing is written as one piece (a person is head and shoulders together).
- A position is a fraction of the box (`0.5`), or `at(fraction, offset)` for a part that keeps its size however
  the shape is stretched (a parallelogram leans by 18 at any width).
- `halfShort(from)` is half the shape's shorter side, measured from a place: what keeps a circle round and a
  pill's ends half circles. It is the length `short`, which a Measure can name like a number property
  (`OWN_LENGTHS` in `src/core/outline.ts`).
- `roundCornered(radius)` is a box with fixed round corners; `ring(x, y, radius)` a small fixed circle.

Three things every shape gets from the screen, whatever its outline:

- **A line ends on the outline** (`src/diagrams/freeform/onOutline.ts`). The core puts an attached end on a side
  of the shape's box; where the line is drawn, the end is carried on, square to that side, to where it first
  meets the first piece of the outline. So a line onto a triangle ends on its sloping side. Kinds that say where
  their own lines end (`CanvasKind.ends`) are left as they say.
- **An outline that closes nothing is held by its box** (`ShapeView.tsx`): a divider is a line, and a line is
  hard to press.
- **Its tile shows it at its own proportions** (`Rail.tsx`): a phone is tall in the palette too. A container is the
  exception: its size is room for what goes in it, so its tile is the usual box.

### The system kind

`src/kinds/system` is the system canvas, built beside the system diagram that is on screen today (which still
draws from `src/domain/model.ts`):

- `blueprints.ts`: one shape per component type in `shared/component-types.json`, an environment, a call and a link.
  A blueprint says what the thing is anywhere (a Postgres has tables).
- `index.ts`: the kind. Each component's adapter adds its load fields and says how it behaves (`carries: 'store'`);
  a call `calls`, an environment `bounds`, a link `joins`.
- `derive.ts`: load, capacity and latency, worked out from a canvas and never stored. It asks the kind what each
  shape is there, so a shape given an adapter takes part with no change to it.
- `convert.ts`: today's system diagram to a canvas and back, losing nothing.

The sums themselves are still `src/domain/engine.ts`, which now works over a plain graph of components and calls
(`carry`), so both the diagram and the canvas use the same code. `features/core/system-kind.feature` holds the two
to the same answers on the example and on the fixtures the server is checked against.

### The sequence and class kinds

`src/kinds/sequence` and `src/kinds/class` are built the same way as the system kind, beside the screens that are
there today: blueprints, the kind, and a converter (`convert.ts`) from today's model and back.

- **A sequence stores order, not positions.** The order of steps is the order of the canvas's shapes. A block
  (alt, opt, loop, par) is a container: its messages have it as their parent. Each "else" is a `branch` inside the
  block, holding what follows it. A block has no closing row; it ends where its contents do.
- **A class is a shape whose id is its name**, with its fields and methods as properties. A relation is a line; the
  numbers at its ends are the line's end labels. A class nobody has placed carries `unplaced`, added by the kind.

### The class screen is the canvas screen

A class diagram is a canvas of the class kind, drawn by the same screen as free-form (`src/diagrams/freeform`).
`src/diagrams/class` holds only what a class diagram adds:

- `index.ts`: the module. It spreads the free-form module and replaces the palette, the panel, Organise, the keys
  1 to 5, T (copy as class text), and what a paste that is not shapes means (class text, code, Mermaid).
- `classBox.tsx`: the renderer for a class (bar, stereotype, name, fields, methods), and how big that is.
- `lens.ts`: the canvas read as classes and relations (`ClassDoc`), for the code that thinks in them: the panel,
  the Code tab, the importers, Organise. `changeDoc(recipe)` edits through that view and writes the result back into
  the canvas (`src/kinds/class/merge.ts`), keeping each shape's style and place and every other shape.
- A relation's ends and dashes come from its type through the kind's `look` (`src/kinds/class/index.ts`), under the
  line's own style. The kind's rule keeps class names identifiers and unique.

Three hooks let a kind change what the canvas screen does, each keyed by the kind and none naming a shape:
`relabel` (typing on a class renames it everywhere), the kind's first offered line (a drawn line is a relation), and
a renderer's `size` and `writesLabel`.

A class file saved before this (`model.classes`, `layout.positions`) is made a canvas as it is opened, in the app
(`readAny`) and on the server (`read` in `src/server/index.ts`). The server's class tools still take and return
classes and relations; the app's own converters turn them into shapes and back (`classesOf`, `classCanvas`).

### A sequence is a canvas; its screen is still its own (for now)

What is stored for a sequence diagram is a canvas of the sequence kind (`src/kinds/sequence`): lifelines and steps
are shapes, in order, and a block holds its steps. The server stores and reads the same, with the app's own
converters (`sequenceOf`, `sequenceCanvas` in `src/server/index.ts`), and a file of before is made a canvas as it
is read, as the app does on opening one.

### A sequence is a canvas; its tools say their edits to the core

A sequence stores an order: the canvas's own list of shapes. In the app the canvas is the only thing edited, and
every tool of the sequence says its change as edits (`src/diagrams/sequence/actions.ts`, `lens.ts`).

- **Adding a step** (a message, a note, a reply, a branch, pasted rows) is `insert` of its shapes (`stepShape`,
  `stepShapes`, `participantShape` in `src/kinds/sequence/convert.ts`), put where a row is.
- **Where a row is** (`src/kinds/sequence/steps.ts`): the screen speaks of rows ("drop it at row 4"); `rowPlace`
  turns a row number into what an edit needs, the block or branch the step is inside and the shape it goes before
  or after. `lifelinePlace` does the same for a lifeline.
- **Moving a step or a lifeline** is `place` (a core command: put a shape, with what is inside it, before a shape
  or after a shape and what is inside that), with `setParent` when it changes block. A block moves with its body.
- **Changing a lifeline or a step** is `editPart(id, recipe)` in `lens.ts`, as for a system: the recipe changes the
  part as it is read, and what differs between its shape before and after is said (`editsBetween`).
- **A lifeline's id** cannot be edited (no shape's can): the lifeline is inserted again under the new id where it
  stood, the messages and notes that named it are pointed at the new one, and the old one is deleted.
- **A whole sequence made into another** (its text retyped, rows wrapped in a block) is `makeSequence`, said by
  `editsToMake(canvas, before, after)` in `src/core/diff.ts`: shapes in both lists are edited where they differ,
  new ones inserted, missing ones deleted, and the order put right moving as few shapes as that takes.
- **Which system a sequence draws on** (`uses`) is the canvas's, not a shape's: `setUses` sets it.
- **What reads the canvas as lifelines and rows** (`seqOf`, `seqDoc()`): the layout, the text, and for now the
  panel and the drawing. Nothing is written back through it. `makeSequence` uses `withSequence` only to work out
  what the shapes should be (keeping each shape's group and the styles the sequence does not read).

### A shape's properties are its fields, on every canvas

A property's definition says what it is (name, type, default) and how it is offered for editing: `label`,
`options`, `min`, `max`, `step`, `wide` (`PropertyDefinition` in `src/core/model.ts`). A property with a label is a
field in the details panel; one without is edited some other way (a database's tables, a class's members).

- `fieldsOf(definition, only?)` in `src/core/properties.ts`: the properties offered as fields, in order.
- `PropertyFields` in `src/diagrams/freeform/Properties.tsx` draws them for one shape, each by its type (number,
  tick box, choice, text), and saves with `setProperty`. It knows no property by name. The form fields themselves
  are in `src/ui/fields.tsx`.
- The screen's own panel shows them for any shape; a kind's panel puts them among its own tools. The system's
  component panel does: its fields are no longer listed by the panel but read from the component's definition.
- A system component's fields are still written once, in `shared/component-types.json` (the server reads it
  too); `fieldOf` in `src/kinds/system/blueprints.ts` carries each onto the property of that name.
- A choice can name its options (`optionLabels`: "vpc" is shown as "VPC"); text can have a `placeholder`.
- An environment's kind, provider, owner and note, and a call's calls per request, are fields of this kind too.
- A kind's own panel ends with `PropertySection`, which shows whatever fields the shape has that the panel does
  not edit with tools of its own: the class and sequence panels do. So a shape's fields are there on every
  canvas. (A class's kind and stereotype, a block's kind, are still the panels' own: each does more than set a
  value.)
- To give a new kind of shape fields on every canvas: give its properties labels. No panel code.

### A component's card is drawn by the screen, as a shape

A component's blueprint names the "component" renderer (`src/diagrams/system/Card.tsx`), so the canvas screen
draws each card as it draws any shape: in its place in the drawing order, in the box the kind's `arrange` gives it.

- What the card shows is read from its own shape (`componentOf` in `src/kinds/system/convert.ts`), not from the
  whole canvas read as a system. What the system adds is asked for by the card: the load it carries, whether a
  connection is being drawn onto it, which endpoints the selected connection calls (`endpointCalls.ts`).
- A renderer that `paintsBody` paints the whole shape; the screen keeps the outline, unseen, to press and measure.
- `layerDrawn` (`src/diagrams/freeform/model.ts`) is what a kind's layer itself paints: what the kind draws, less
  the shapes a renderer draws. The system's layer now paints environments and connections only.
- A kind's view can give a `Top` layer, drawn over the screen's shapes (a connection's label, foreign keys), and
  name one shape to draw last (`onTop`: the selected card, so an opened one is not covered).
- Since a card is in the drawing order, a plain shape made before it is under it, as on any canvas.
- An environment is drawn the same way (the "environment" renderer, `src/diagrams/system/Environment.tsx`): what
  its frame says is read from its own shape (`containerOf`); where it is drawn is asked of the system, because
  while components are dragged a frame stays round where they were. Like every frame the screen draws on a
  kind's canvas, it is drawn before the kind's layer, so connections run over it.
- A connection is drawn the same way (the "call" line renderer, `src/diagrams/system/Connection.tsx`): the
  screen says where the line runs, and the renderer paints it the system's way (red when what it calls is
  overloaded, dashed where it crosses an environment). The label chip is in the system's `Top` layer, at the
  middle of the route the screen gives. The system's layer paints nothing now.
- A kind's view can ask for some lines to be drawn `under` every shape but a frame (a system's calls).

### A line runs straight, curved, in elbows or in one smooth sweep

`route` is a style every line takes (`src/styles/types.ts`); `src/diagrams/freeform/route.ts` draws each.

- **smooth**: one sweep from the side of one shape to the side of another, leaving and arriving square to each.
  It needs both ends on a side and no bends; otherwise it is a curve through its points. It is the curve a
  system's connection has always been, and a call's own default (`route: 'smooth'` in its style map), so a
  system reads as before. Any line on any canvas can take it from the style bar.
- **elbow** finds its own way round shapes (`routes.ts`, `src/core/routing.ts`). A connection is set to it, or to
  straight, from its panel; the label follows the route.
- **Where a line's ends are** is `lineEnds` in the core, unless the canvas's kind says otherwise (`ends` on
  `CanvasKind`, asked through `endsOf` in `src/diagrams/freeform/model.ts`). The system says: a call whose ends
  float joins each card on the side the other lies, at the middle of the card's header (`ends` in
  `src/kinds/system/arrange.ts`).

### What a card says is said where a component is defined

The chips under a component's name are read from its definition. A property says how it is `said`
(`Said` in `src/core/model.ts`): with a label ("key", "userId"), as a count ("12 partitions"), as one of two words
(FIFO or standard), as a percentage, as a list's count and items, only while another property is on, or only while
load is shown.

- `chipsOf` in `src/kinds/system/chips.ts` builds the chips from that and fits them across the card. It knows no
  component type and no property by name.
- What each property says is in `src/kinds/system/blueprints.ts` (`SAID`, and `SAID_BY` where one type says a
  property its own way: an SQS queue's key is its "group"). A new type or property gets its chip there.
- A card's height, and how much of an opened list fits, depend on its chips, so they are the kind's too
  (`src/kinds/system/cardSize.ts`). Frames and Organise (`src/domain/frames.ts`, `layout.ts`) are told how tall
  a card is; `src/kinds/system/layout.ts` hands it to them.

### How code is written here

A file should read like sentences in the words of what it is about. `cardText.ts` ends with what a card says:
its block properties' lines, wrapped to the room in the card, at most so many of them, the last ending in "…".

- **Compose.** A thing is built from smaller named functions with `pipe` (from `remeda`): `filter`, `map`,
  `flatMap`, `sumBy`. Loops and counters live at the bottom, inside the one function that needs them.
- **Before writing a function, look for it**, in this order: is it already in the repo; does a library the project
  has do it; would a library do it better. Markdown is read by `marked` (the parser the notes editor ships), not
  by hand.
- **What is said more than once is said once**, in `src/lib`:
  - `wrapPieces` lays anything that has a width out in lines no wider than a room; `wrapWords` is that for plain
    text and `atMostLines` cuts the result short. Every wrapper in the app is one of these: a card's text, a
    free-form label, a sequence's labels, a connection's notes, an endpoint's path.
  - `oncePerObject` is a function whose answer for an object is worked out once (the app's data is never changed
    in place, so the answer stays true); `rememberedPerObject` is the same with a key. A cache written out by
    hand is left only where it has a condition of its own (a draft is not kept; a result is reused when a
    diagram only moved).
  - `startWhenSetFrom` / `pointSetFrom`: a thing set from its left, middle or right; a block that grows down,
    both ways or up.
- **A table instead of a chain of ifs** where each case is a row: what each markdown token says (`BLOCKS`,
  `WITHIN_A_LINE`), how much of a thing lies before the edge it is set from (`SHARE_BEFORE`).
- **Numbers that are reckoned stay**, behind a name and a note on where they come from (the letter-width table).

Older files are not all written this way yet; a file is brought to it when it is next worked on.

### An assistant draws with the same edits

The connector's drawing tools (`create_canvas`, `list_shape_types`, `get_canvas`, `add_shapes`, `connect_shapes`,
`update_shapes`, `remove_shapes`) are thin: `CanvasTools.java` carries the request to the app's code and stores
what comes back. What a request means is in `src/server/canvasTools.ts`: it turns "a rectangle called Orders" into
the core's edits and applies them through the same editor as the screen, so the same rules refuse the same things.

- **Every kind of diagram.** Every kind is stored as a canvas of shapes, so the tools run on all of them
  (`DiagramService.editCanvas` hands over the stored canvas, where a system's own tools get components). What
  can be added is what the kind's palette offers on the screen: any plain shape on a free-form diagram; frames,
  text and lines on a system, sequence or class diagram. A kind's own parts are added with its own tools, and
  can then be moved, styled, framed and removed here. A line out of a shape is the line its kind draws (`lineFrom`).
- **A shape given no place gets a free one** (`FreePlaces`): in rows under everything on the canvas and
  everything the same request places.
- **Removing is the screen's removing** (`src/kinds/removal.ts`, used by both): a connection goes with either
  shape it joins, and the kind says what else must change first.
- Checked in `features/core/assistant-drawing.feature`; the join to the server in `DrawingToolsTest` and
  `DrawingOnStoredDiagramsTest`.

### An assistant looks at what it drew through a view link

The server cannot draw a diagram (the picture is made by the app in a browser), so the connector hands out a link.
`get_view_link` (`ViewTools.java`, `ViewLinks.java`) makes a token that shows one diagram, read-only and without
sign-in, for 15 minutes; it is its own table (`view_links`), not the owner's share link. The link opens
`/app?v=<token>`, the **bare view** (`src/view/bare.ts`): the same app with everything but the canvas hidden
(`:root[data-bare]`), the diagram fitted to the whole window, light or dark as `?theme=` asks. When it is drawn and
fitted the page sets `data-view-ready` on `<html>`, which is what whoever takes the picture waits for. The drawing
tools' descriptions and the server's instructions tell an assistant to look after it draws.

### A description is a property, read on the card

Every type of component has a `description`. Nothing was added to the card for it by name: it is a property the
component's adapter adds (`src/kinds/system/index.ts`), and three things it says about itself place it.

- **Its type is `markdown`.** A type is a capability (`src/capabilities`), and a capability brings what goes with
  it: its editor (`editorFor` in `src/capabilities/editors.tsx`: text, number, yes-no, markdown), so the
  properties section (`PropertyFields`) asks for the editor of a property's type and names none; and how its
  value reads as lines of words (`lines` on the capability: `markdownLines` gives bold, italic, code, links, list
  bullets and tick boxes, and names what a line cannot hold, such as a table). A new type (JSON, SQL) is a
  capability and an editor; no panel changes.
- **It is `said` as a block** (`Said.block`): in full under the name, where other properties are chips. `chipsOf`
  leaves block properties out; `cardText` (`src/kinds/system/cardText.ts`) wraps them to the card: 4 lines on a
  closed card, 12 on an opened one, the last line ending in "…" when there is more. It knows no property by name
  and nothing of markdown. Widths are reckoned from a table of the font's character widths, never measured, so
  layout and drawing agree; the app scenarios measure the drawn text against the card.
- **The card's size follows** (`cardSize.ts`): `textPush` is how much taller the text makes a card (on a card
  with no chips the text takes their line), and an opened card's chips and list start under it. A card with more
  text than it shows closed gets the open arrow, whatever its type.

In the details panel the description sits in Identity, with a line saying how much of it the card shows.

It is also typed on the card. The drawn text is marked as the text of its property (`data-text`, with the width
it wraps at and the colour it is written on), so a double-click on it opens the canvas screen's editor there
(`LabelEditor.tsx`). Which editor that is comes from the property's type: `inPlaceEditors` in
`src/capabilities/editors.tsx` gives markdown its own (formatted as it is typed, all of the text, saved as it is
typed, one undo step); a type with none, and any label, is typed in the plain `TextBox`. Both are built from the
same pieces (`typed.ts`: the drawn text's letters and lines, the phone's scale, the corner it is set from), and
the editor follows the text frame by frame (`useReadEveryFrame` in `src/lib`).

### Load hangs below a card, in a drawer

While load is shown each card has a drawer below it that fills as the component does.

- What it says is `drawerSays` in `src/kinds/system/drawer.ts`, from the component's load and never its type;
  `fitDrawer` picks the words that fit the card's width. `Drawer` in `NodeView.tsx` draws it.
- It is outside the card's box, so switching load moves no card. Frames and Organise keep `CARD_ROOM` below every
  card for it (`src/kinds/system/layout.ts`).
- The screen is told of it by the kind's view (`KindView.hangs`): `withHanging` in `src/diagrams/freeform/model.ts`
  gives the boxes with it. A line on a shape's bottom joins there, elbow lines go round it, and it can be dropped on.

### A class diagram is a canvas; its tools say their edits to the core

As for a sequence and a system, every change the class tools make is said as edits (`src/diagrams/class/lens.ts`,
`actions.ts`).

- **Adding** a class is `insert` of its shape (`classShape`); pasted classes and their relations are one `insert`
  (`classShape`, `relationShape` in `src/kinds/class/convert.ts`).
- **Changing a class or a relation** is `editPart(key, recipe)`: a class by its name, a relation by its id. The
  recipe changes it as it is read; what differs between its shape before and after is said (`editsBetween`). A
  class's look, its place and its other properties (its corner radius) are not touched; a relation's end that
  stays on the same class keeps where on the class it sits.
- **Renaming a class** is `setLabel` on its box, and the members of every class that were typed with the old name
  changed to the new. Relations join the boxes' shapes, not their names, so they need no edit.
- **Organise** moves each class with `move`, a little at a time, as the system's does.
- **Classes read in from code, and the Code tab** are `makeClasses`: what the classes should be is worked out by
  `withClasses` (a class keeps its shape, look and place), and said by `editsToMake`.
- **What reads the canvas as classes and relations** (`classesOf`, `classDoc()`): the text, the importers, and for
  now the panel. Nothing is written back through it.

### A system diagram is a canvas; its screen and the server's engine read it as components

What is stored for a system diagram is a canvas of the system kind, and in the app it is the only thing that is
edited: every tool says its change to the core as edits on shapes.

- **Adding** is `insert` of one shape (`componentShape`, `environmentShape`, `linkShape` in
  `src/kinds/system/convert.ts`); deleting is the screen's Delete.
- **Changing a part** is `editPart(id, recipe)` in `src/diagrams/system/state.ts`. The recipe is handed the part
  as the system reads it (a component with its type's fields, a connection, an environment, a link) and changes
  it; what it changed is said as edits on the part's shape (`editsBetween`, `src/core/diff.ts`). What the canvas
  alone knows about the shape (its group, a plain frame it is in, its other styles) is not touched. The panel's
  fields, colours and tables all go this way; `editParts` changes several parts in one step (renaming a table
  moves the foreign keys in every database that points at it).
- **What reads the canvas as components and connections** (`sysOf`, `sysDoc()`): the load engine, the layout, and
  for now the panel and the drawing. A part that did not change is the same object as before, so load is not
  worked out again while something is only dragged. Nothing is written back through it.
- **The server** still changes a system as components and connections: a stored canvas is read as that (`read`),
  and what a tool leaves is merged back into the canvas (`storeSystem`, `withSystem`), by the app's own converters
  (`src/server/index.ts`). So no MCP tool changed, and `get_diagram` still answers in components and connections.

`toFile(doc)` still writes a file of before canvases: it is what the engine's fixtures are written in, and the app
and the server both still open it. `sysToFile(canvas)` is what the app saves.

### The server runs the app's own code

The server is Java, and it has to know what a diagram means too: its MCP tools evaluate a system, organise it, read a
sequence as text, turn a canvas into components and back. That was written twice, in TypeScript and in Java ports
kept in step by tests. Now it is written once:

- `src/server/index.ts` is what the server may call. Each function takes and returns JSON text.
- `bun run build:server` bundles it into one script, `backend/src/main/resources/app-code/cistem.js` (not in git;
  the Docker build and CI make it).
- `AppCode.java` loads the script in a JavaScript engine inside the server (GraalJS) and calls it. One context, one
  caller at a time; a call takes a few milliseconds. The script takes a second or two to load, once, in the
  background as the server starts (`AppCodeWarmUp`).

`evaluate` (`AppCode.compute`), `auto_organise` (`organise`), the sequence tools' text (`readSequence`,
`writeSequence`, `keepFromBefore`), reading a stored file of any kind and version (`read`), and the three
converters between a canvas and what a kind's tools speak in (`storeSystem`, `sequenceOf`/`sequenceCanvas`,
`classesOf`/`classCanvas`) all go this way. There is no Java copy of any of them: `Engine`, `Layout` and `Seq` in
Java are only the types the tools read results as. `AppCodeTest` holds the server to fixtures the app writes
(`bun test/parity-fixtures.ts`): a diagram, and what the app works out for it.

What is still Java is what is the server's own: storing and sharing diagrams, sign-in, and the MCP tools
themselves, which edit a system as components and connections. To give the server something more of the app's,
add a function to `src/server/index.ts` and call it from `AppCode`.

### Arrange: a kind can say where its shapes are drawn

`CanvasKind.arrange(canvas)` returns a box for each shape the kind places and the points each line it places runs
through. Nothing it returns is stored. The canvas screen asks for it in two places and nowhere else:

- `boxesOf` (`src/diagrams/freeform/model.ts`) uses the kind's box for a shape that has one;
- `drawnLine` (`routes.ts`) runs a line through the kind's points when it has them.

A shape its kind places cannot be dragged to another spot or resized (`isArranged`); a shape the kind does not place
(a sticky note on a sequence) is drawn where it is stored, as on free-form.

The sequence kind's arrangement is `src/kinds/sequence/arrange.ts`. It reuses the sequence's own layout
(`layoutSeq`), so a lifeline, message, note or block lands where the sequence screen draws it today.

### The sequence screen is the canvas screen

A sequence is drawn by a layer (`src/diagrams/sequence/Canvas.tsx`, `SeqLayer`): per-shape drawing does not suit
it, since its lifelines run the whole height, activation bars stack on them, and a block's label sits over
everything inside it. Its lifelines, messages, notes and blocks are shapes like any other, and the screen handles
them: one selection, its selection box, its Delete, grouping, its resize handles on a lifeline's head, a plain
arrow attaching to a head. `src/diagrams/sequence/selection.ts` says what a selected shape is to a sequence (a
lifeline or a row), which is how its panel is chosen.

It keeps an order, not positions (`arrange` works out where things are drawn), so a drag reorders (`reorder` in
its view). The screen, the text format and the layout still read the canvas as participants and rows
(`src/kinds/sequence/merge.ts`): `seqOf(canvas)` gives that, and `changeSeq(recipe)` writes back, keeping what
only the canvas knows about a shape (its group, its other styles).

### The system screen is the canvas screen too

A system is drawn by a layer (`src/diagrams/system/Canvas.tsx`, `SysLayer`): environments, connections, cards with
their load, labels. Its components, connections and environments are shapes like any other, and the screen handles
them: one selection (`{ type: 'shape' }`), the screen's move (into and out of environments, as with any frame),
its resize handles, its selection box, its Delete. `src/diagrams/system/state.ts` says what a selected shape is to
the system (`partOf`: a component, a connection, an environment), which is how the system's panel is chosen.

The drawing, the load engine and the layout read the canvas as components and connections
(`src/kinds/system/merge.ts`): `sysOf(canvas)` gives that, with a part that did not change being the same object
as before.
