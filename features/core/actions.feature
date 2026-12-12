Feature: Actions
  An action is one thing that can be done to what is selected, and the edits that do it. Actions
  are worked out from what is selected: one for each style field its shapes take, and one for each
  command that applies. Nothing lists them by hand, so a toolbar, a phone's bottom bar and Claude
  all offer the same things, and a new style field shows up in all of them.

  Background:
    Given an empty canvas
    And the plain shapes
    And a "rectangle" called "Orders" at 0, 0
    And a "rectangle" called "Ledger" at 300, 0
    And there is an "arrow" called "reads" from "Orders" to "Ledger"

  Rule: Nothing selected, nothing to do

    Scenario: No actions without a selection
      When nothing is selected
      Then there are no actions

  Rule: One action for each style field the selection takes

    Scenario: A shape has fill actions and no line ends
      When "Orders" is selected
      Then the actions include "Fill colour, Fill mode, Line dash, Text size, Bold"
      And the actions do not include "Start marker, End marker, Route"

    Scenario: A line has ends and a route, and no fill
      When "reads" is selected
      Then the actions include "Start marker, End marker, Route, Line dash"
      And the actions do not include "Fill colour, Fill mode"

    Scenario: A shape and a line together offer both
      When "Orders, reads" is selected
      Then the actions include "Fill mode, End marker"

    Scenario: An action's choices are its field's choices, and it knows what is drawn now
      When "Orders" is selected
      Then the action "Line dash" offers "solid, dashed, dotted"
      And the action "Line dash" is now "solid"

    Scenario: Doing an action sets the field
      Given "Orders" is selected
      When I do "Line dash" with "dashed"
      Then the "lineDash" of "Orders" is drawn "dashed", from the shape itself

    Scenario: Doing it on a mixed selection changes only the shapes that take the field
      Given "Orders, reads" is selected
      When I do "End marker" with "diamond"
      Then the "endMarker" of "reads" is drawn "diamond", from the shape itself
      And "Orders" stores no style

    Scenario: A field that depends on another waits for it
      Given "Orders" is selected
      Then the actions do not include "Fill style"
      When I do "Look" with "sketch"
      And "Orders" is selected
      Then the actions include "Fill style"

  Rule: One colour colours a shape's fill and border, or a line

    Scenario: Colour on a shape
      Given "Orders" is selected
      When I do "Colour" with "blue"
      Then the "fillColor" of "Orders" is drawn "blue", from the shape itself
      And the "lineColor" of "Orders" is drawn "blue", from the shape itself

    Scenario: Colour on a line
      Given "reads" is selected
      When I do "Colour" with "red"
      Then the "lineColor" of "reads" is drawn "red", from the shape itself

  Rule: One action for each command that applies

    Scenario: One shape can be ordered and deleted, not grouped
      When "Orders" is selected
      Then the actions include "Bring to front, Send to back, Delete"
      And the actions do not include "Group, Ungroup"

    Scenario: Two shapes can be grouped; a group can be ungrouped
      Given "Orders, Ledger" is selected
      Then the actions include "Group"
      When I do "Group"
      And "Orders, Ledger" is selected
      Then "Orders" and "Ledger" are in the same group
      And the actions include "Ungroup"
      And the actions do not include "Group"

    Scenario: Deleting a shape and the line attached to it, together
      Given "Orders, reads" is selected
      When I do "Delete"
      Then there is no "Orders" on the canvas
      And there is no "reads" on the canvas
      And there is a "Ledger" on the canvas
