Feature: The bar at the bottom of a phone
  On a narrow screen a bar floating at the bottom holds what you need next, in reach of a thumb. With
  nothing selected: things to add, and for a diagram that has one, its verdict. With something selected: what can
  be done to it. The bar is given its actions; the same ones a wide screen's toolbar offers.

  Background:
    Given I am on a phone
    And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

  Rule: Nothing selected: things to add

    Scenario: What the bar offers
      Then the bar offers "Line, Text, Sticky, Rectangle"

    Scenario: A diagram with a verdict shows it on the bar
      When I start a new "Sequence" diagram from the projects
      Then the bar reads "Sequence"

    Scenario: A drawing or a class diagram has no verdict, and no count in its place
      Then the bar has no verdict
      When I start a new "Class" diagram from the projects
      Then the bar has no verdict

    Scenario: Add opens the palette
      When I tap "Add" on the bar
      Then the shapes palette is open

    Scenario: Adding a line from the bar
      When I tap "Line" on the bar
      And I tap empty canvas
      Then the diagram has 2 shapes and 2 lines

  Rule: Something selected: what can be done to it

    Scenario: A shape's actions take the place of the floating toolbar
      When I tap "Orders"
      Then the bar offers "Details, Colour, Fill, Line, Text, Look, Label, Duplicate, Delete, More"
      And the style toolbar is not on the screen

    Scenario: A line's actions
      When I tap the line "reads"
      Then the bar offers "Details, Colour, Line, Ends, Route, Text, Look, Label, Duplicate, Delete, More"

    Scenario: Selecting does not open the details panel by itself
      When I tap "Orders"
      Then the details panel is not showing

    Scenario: One colour for the fill and the border
      Given I tap "Orders"
      When I tap "Colour" on the bar and choose "blue" for "colour"
      Then "Orders" stores the style "fillColor" "blue"
      And "Orders" stores the style "lineColor" "blue"

    Scenario: A choice from a group
      Given I tap "Orders"
      When I tap "Fill" on the bar and choose "solid" for "fillMode"
      Then "Orders" stores the style "fillMode" "solid"

    Scenario: A line's end
      Given I tap the line "reads"
      When I tap "Ends" on the bar and choose "diamond" for "endMarker"
      Then "reads" stores the style "endMarker" "diamond"

    Scenario: The choices never cover what they change
      Given I tap "Orders"
      When I tap "Text" on the bar
      Then the choices are above the bar and clear of "Orders"

    Scenario: Delete can be read: red words, not a red block
      When I tap "Orders"
      Then "Delete" on the bar has no background

    Scenario: Delete (the line stays, with a loose end)
      Given I tap "Orders"
      When I tap "Delete" on the bar
      Then the diagram has 1 shape and 1 line
      And the bar offers "Line, Text, Sticky, Rectangle"

    Scenario: Duplicate
      Given I tap "Ledger"
      When I tap "Duplicate" on the bar
      And I tap empty canvas
      Then the diagram has 3 shapes and 1 line

    Scenario: Label starts typing on the shape
      Given I tap "Orders"
      When I tap "Label" on the bar
      And I type " service" and press Enter
      Then I see the shape "Orders service"

    Scenario: Details is the first thing on the bar, one tap away
      Given I tap "Orders"
      Then the first thing on the bar is "Details"
      When I tap "Details" on the bar
      Then the details panel is showing

    Scenario: With nothing more to offer, there is no More
      Given I start a new "System" diagram from the projects
      When I tap the component "Clients"
      Then the bar offers "Details, Duplicate, Delete"

  Rule: A wide screen has no bottom bar

    Scenario: The toolbar floats over the selection, as before
      Given I am on a wide screen
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I click "Orders"
      Then the style toolbar is showing
      And there is no bottom bar
      And the zoom buttons are showing, and there is no fit button over the canvas
