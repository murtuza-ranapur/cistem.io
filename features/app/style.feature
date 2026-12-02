Feature: Styling shapes, lines and the canvas
  The details panel shows a style for the selected shapes: fill, line, text, and for a line its two
  ends. With nothing selected, it shows the canvas: its background, and the look every shape on it
  starts with. Anything set at that level has a reset, which puts it back to inheriting.

  Background:
    Given a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

  Rule: A shape's style is set from the panel

    Scenario: Pick a fill colour
      When I click "Orders"
      And I choose "blue" for "fillColor" in the style panel
      Then "Orders" stores the style "fillColor" "blue"
      And "Orders" is filled with a blue

    Scenario: Make the border dashed and thick
      When I click "Orders"
      And I choose "dashed" for "lineDash" in the style panel
      And I choose "thick" for "lineWidth" in the style panel
      Then "Orders" stores the style "lineDash" "dashed"
      And the border of "Orders" is dashed

    Scenario: Make the label bold
      When I click "Orders"
      And I choose "true" for "bold" in the style panel
      Then the label of "Orders" is bold

    Scenario: Reset puts a field back to inheriting
      When I click "Orders"
      And I choose "blue" for "fillColor" in the style panel
      And I reset "fillColor" in the style panel
      Then "Orders" stores no style

    Scenario: A style change is one undo step
      When I click "Orders"
      And I choose "red" for "fillColor" in the style panel
      And I undo
      Then "Orders" stores no style

  Rule: A line's two ends can be styled

    Scenario: A diamond at the start and an open arrow at the end
      When I click the line "reads"
      And I choose "filled-diamond" for "startMarker" in the style panel
      And I choose "open-arrow" for "endMarker" in the style panel
      Then "reads" stores the style "startMarker" "filled-diamond"
      And "reads" stores the style "endMarker" "open-arrow"
      And "reads" is drawn with a mark at its start and its end

    Scenario: No arrowhead at all
      When I click the line "reads"
      And I choose "none" for "endMarker" in the style panel
      Then "reads" is drawn with no marks

  Rule: Several shapes are styled together, each with what it takes

    Scenario: A fill colour goes to the shapes, not the line
      When I click "Orders"
      And I shift-click the line "reads"
      And I choose "green" for "fillColor" in the style panel
      Then "Orders" stores the style "fillColor" "green"
      And "reads" stores no style

    Scenario: A line colour goes to both
      When I click "Orders"
      And I shift-click the line "reads"
      And I choose "red" for "lineColor" in the style panel
      Then "Orders" stores the style "lineColor" "red"
      And "reads" stores the style "lineColor" "red"

  Rule: The canvas has a background and defaults for its shapes

    Scenario: A grid instead of dots
      When I open the details panel with nothing selected
      And I choose "grid" for "background" in the style panel
      Then the canvas stores the style "background" "grid"
      And the canvas is drawn on a grid

    Scenario: Plain paper
      When I open the details panel with nothing selected
      And I choose "plain" for "background" in the style panel
      Then the canvas is drawn on plain paper

    Scenario: A default fill for every shape on the canvas
      When I open the details panel with nothing selected
      And I choose "teal" for "fillColor" in the style panel
      Then the canvas stores the style "fillColor" "teal"
      And "Orders" is filled with a teal
      And "Orders" stores no style

    Scenario: A shape's own style beats the canvas default
      When I open the details panel with nothing selected
      And I choose "teal" for "fillColor" in the style panel
      And I click "Orders"
      And I choose "blue" for "fillColor" in the style panel
      Then "Orders" is filled with a blue
      And "Ledger" is filled with a teal
