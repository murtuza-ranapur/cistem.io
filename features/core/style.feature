Feature: Style
  A style is how a shape looks: colours, line, text, and for a line its two ends. Shapes and the
  canvas keep only what someone set. Everything else is worked out going up: the shape, its kind,
  the canvas, then the app. The app's defaults are never copied into a diagram, so changing one
  changes every diagram that doesn't set it.

  Background:
    Given an empty canvas
    And the plain shapes
    And a "rectangle" called "Orders" at 0, 0
    And a "rectangle" called "Ledger" at 200, 0

  Rule: A shape inherits what it doesn't set: kind, then canvas, then app

    Scenario: A new shape is drawn with the app's defaults and stores no style
      Then the "fillColor" of "Orders" is drawn "neutral", from the app
      And the "lineDash" of "Orders" is drawn "solid", from the app
      And "Orders" stores no style

    Scenario: The canvas sets a default for every shape on it
      When I set the canvas style "fillColor: teal"
      Then the "fillColor" of "Orders" is drawn "teal", from the canvas
      And the "fillColor" of "Ledger" is drawn "teal", from the canvas
      And "Orders" stores no style

    Scenario: A kind's own default beats the canvas
      Given a "sticky" called "Note" at 0, 200
      When I set the canvas style "fillColor: teal"
      Then the "fillColor" of "Note" is drawn "amber", from its kind

    Scenario: A frame is dashed until told otherwise
      Given a "frame" called "AWS" at 0, 400, 300 wide and 200 high
      Then the "lineDash" of "AWS" is drawn "dashed", from its kind

    Scenario: A shape's own style beats everything
      When I set the canvas style "fillColor: teal"
      And I set the style of "Orders" to "fillColor: blue, bold: true"
      Then the "fillColor" of "Orders" is drawn "blue", from the shape itself
      And the "bold" of "Orders" is drawn "true", from the shape itself
      And the "fillColor" of "Ledger" is drawn "teal", from the canvas

    Scenario: Clearing a field puts it back to inheriting
      Given I set the canvas style "fillColor: teal"
      And I set the style of "Orders" to "fillColor: blue"
      When I clear the style "fillColor" of "Orders"
      Then the "fillColor" of "Orders" is drawn "teal", from the canvas
      And "Orders" stores no style

    Scenario: Changing an app default changes every diagram that doesn't set it
      Given I set the style of "Ledger" to "fillColor: red"
      When the app's default "fillColor" becomes "violet"
      Then the "fillColor" of "Orders" is drawn "violet", from the app
      And the "fillColor" of "Ledger" is drawn "red", from the shape itself

    Scenario: A style change is one undo step
      When I set the style of "Orders" to "fillColor: blue, lineWidth: thick"
      And I undo
      Then "Orders" stores no style

  Rule: Lines have ends; the canvas has a background

    Scenario: A line has an arrow at its end and nothing at its start
      Given there is an "arrow" called "reads" from "Orders" to "Ledger"
      Then the "endMarker" of "reads" is drawn "arrow", from the app
      And the "startMarker" of "reads" is drawn "none", from the app

    Scenario: Both ends of a line can be styled
      Given there is an "arrow" called "owns" from "Orders" to "Ledger"
      When I set the style of "owns" to "startMarker: filled-diamond, endMarker: open-arrow, lineDash: dotted"
      Then the "startMarker" of "owns" is drawn "filled-diamond", from the shape itself
      And the "endMarker" of "owns" is drawn "open-arrow", from the shape itself
      And the "lineDash" of "owns" is drawn "dotted", from the shape itself

    Scenario: A line runs straight until told otherwise
      Given there is an "arrow" called "reads" from "Orders" to "Ledger"
      Then the "route" of "reads" is drawn "straight", from the app
      When I set the style of "reads" to "route: curved"
      Then the "route" of "reads" is drawn "curved", from the shape itself

    Scenario: Every line on a canvas can be an elbow line
      Given there is an "arrow" called "reads" from "Orders" to "Ledger"
      When I set the canvas style "route: elbow"
      Then the "route" of "reads" is drawn "elbow", from the canvas

    Scenario: A line runs straight, curved, elbow or smooth
      Given there is an "arrow" called "reads" from "Orders" to "Ledger"
      When I try to set the style of "reads" to "route: wiggly"
      Then the edit is refused because 'the "route" of "reads" must be one of straight, curved, elbow, smooth'

    Scenario: A line's label can sit beside it
      Given there is an "arrow" called "reads" from "Orders" to "Ledger"
      When I set the style of "reads" to "labelPosition: below"
      Then the "labelPosition" of "reads" is drawn "below", from the shape itself

    Scenario: Only a line has a route
      When I try to set the style of "Orders" to "route: curved"
      Then the edit is refused because '"Orders" has no style "route"'

    Scenario: The canvas background is dots until changed
      Then the canvas background is "dots"
      When I set the canvas style "background: grid"
      Then the canvas background is "grid"

  Rule: Where a label sits is a style like any other

    Scenario: A label sits in the middle until told otherwise
      Then the "labelPosition" of "Orders" is drawn "middle", from the app

    Scenario: A frame's title sits at the top
      Given a "frame" called "AWS" at 0, 400, 300 wide and 200 high
      Then the "labelPosition" of "AWS" is drawn "top", from its kind

    Scenario: A label can go above or below its shape
      When I set the style of "Orders" to "labelPosition: below"
      Then the "labelPosition" of "Orders" is drawn "below", from the shape itself

  Rule: The sketch look is a style like any other

    Scenario: Shapes are clean until told otherwise
      Then the "look" of "Orders" is drawn "clean", from the app

    Scenario: A canvas drawn by hand
      When I set the canvas style "look: sketch, fillStyle: cross-hatch"
      Then the "look" of "Orders" is drawn "sketch", from the canvas
      And the "fillStyle" of "Orders" is drawn "cross-hatch", from the canvas

    Scenario: One shape back to clean on a sketched canvas
      Given I set the canvas style "look: sketch"
      When I set the style of "Orders" to "look: clean"
      Then the "look" of "Orders" is drawn "clean", from the shape itself
      And the "look" of "Ledger" is drawn "sketch", from the canvas

    Scenario: A look must be clean or sketch
      When I try to set the style of "Orders" to "look: wobbly"
      Then the edit is refused because 'the "look" of "Orders" must be one of clean, sketch'

  Rule: Text is a shape that takes only the text fields

    Scenario: Text takes no border or fill
      Given a "text" called "Caption" at 0, 300
      When I try to set the style of "Caption" to "fillColor: blue"
      Then the edit is refused because '"Caption" has no style "fillColor"'

    Scenario: Text takes colour, font and size
      Given a "text" called "Caption" at 0, 300
      When I set the style of "Caption" to "textColor: red, font: hand, textSize: large"
      Then the "font" of "Caption" is drawn "hand", from the shape itself

  Rule: Text comes in five sizes

    Scenario: Huge text, for a title or a hand-drawn label
      When I set the style of "Orders" to "textSize: huge"
      Then the "textSize" of "Orders" is drawn "huge", from the shape itself

    Scenario: A size must be one of the five
      When I try to set the style of "Orders" to "textSize: giant"
      Then the edit is refused because 'the "textSize" of "Orders" must be one of small, medium, large, x-large, huge'

  Rule: A style must fit what the shape takes

    Scenario: A rectangle has no line ends
      When I try to set the style of "Orders" to "endMarker: arrow"
      Then the edit is refused because '"Orders" has no style "endMarker"'

    Scenario: A colour must be one of the named colours, or an exact colour
      When I try to set the style of "Orders" to "fillColor: purple"
      Then the edit is refused because 'the "fillColor" of "Orders" must be one of neutral, blue, violet, teal, green, amber, orange, red, pink, slate, or a colour written like #ff8800'

    Scenario: An exact colour
      When I set the style of "Orders" to "fillColor: #ff8800, textColor: #1a2b3c"
      Then the "fillColor" of "Orders" is drawn "#ff8800", from the shape itself
      And the "textColor" of "Orders" is drawn "#1a2b3c", from the shape itself

    Scenario: An exact colour is written as six hex digits
      When I try to set the style of "Orders" to "fillColor: #f80"
      Then the edit is refused because 'the "fillColor" of "Orders" must be one of neutral, blue, violet, teal, green, amber, orange, red, pink, slate, or a colour written like #ff8800'

    Scenario: The canvas can use an exact colour too
      When I set the canvas style "fillColor: #336699"
      Then the "fillColor" of "Ledger" is drawn "#336699", from the canvas

    Scenario: The canvas has no style it doesn't know
      When I try to set the canvas style "radius: 4"
      Then the edit is refused because 'the canvas has no style "radius"'

  Rule: Style stays local, and is saved

    Scenario: A shape that stands for another keeps its own style
      Given a "rectangle" called "Copy" at 0, 200
      And I point "Copy" at "Orders"
      When I set the style of "Orders" to "fillColor: blue"
      And I set the style of "Copy" to "fillColor: red"
      Then the "fillColor" of "Copy" is drawn "red", from the shape itself
      And the "fillColor" of "Orders" is drawn "blue", from the shape itself

    Scenario: A canvas with styles opens as it was
      Given I set the canvas style "background: plain, lineColor: slate"
      And I set the style of "Orders" to "fillColor: green, align: left"
      When I save the canvas
      And I open what I saved
      Then the canvas is exactly as it was when I saved it
      And I am told nothing
