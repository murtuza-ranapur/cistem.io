Feature: Styling shapes, lines and the canvas
  Selecting shapes or lines shows a style toolbar floating above them. One colour colours a shape
  (its fill and its border) or a line; small pop-overs hold the fill, border, text and line-end
  choices. With nothing selected, the details panel shows the canvas's own settings: its paper, and
  the look everything on it starts with.

  Background:
    Given a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

  Rule: The toolbar floats over what is selected

    Scenario: Selecting a shape shows the toolbar; selecting nothing hides it
      When I click "Orders"
      Then the style toolbar is showing
      When I press Escape
      Then the style toolbar is not showing

  Rule: A shape is styled from the toolbar

    Scenario: One colour colours the fill and the border
      When I click "Orders"
      And I choose "blue" for "color"
      Then "Orders" stores the style "fillColor" "blue"
      And "Orders" stores the style "lineColor" "blue"
      And "Orders" is filled with a blue

    Scenario: A solid fill
      When I click "Orders"
      And I choose "solid" for "fillMode"
      Then "Orders" stores the style "fillMode" "solid"

    Scenario: A dashed, thick border
      When I click "Orders"
      And I choose "dashed" for "lineDash"
      And I choose "thick" for "lineWidth"
      Then "Orders" stores the style "lineDash" "dashed"
      And "Orders" stores the style "lineWidth" "thick"
      And the border of "Orders" is dashed

    Scenario: Huge text, and the shape grows to fit it
      When I click "Orders"
      And I choose "huge" for "textSize"
      Then "Orders" stores the style "textSize" "huge"
      And the label of "Orders" is drawn at 30 px

    Scenario: A bold label in a large serif
      When I click "Orders"
      And I choose "true" for "bold"
      And I choose "serif" for "font"
      And I choose "large" for "textSize"
      Then the label of "Orders" is bold
      And "Orders" stores the style "font" "serif"

    Scenario: A different border colour, from More
      When I click "Orders"
      And I choose "blue" for "color"
      And I choose "red" for "lineColor"
      Then "Orders" stores the style "fillColor" "blue"
      And "Orders" stores the style "lineColor" "red"

    Scenario: Going back to the canvas defaults
      When I click "Orders"
      And I choose "blue" for "color"
      And I go back to the canvas defaults from the toolbar
      Then "Orders" stores no style

    Scenario: A style change is one undo step
      When I click "Orders"
      And I choose "red" for "color"
      And I undo
      Then "Orders" stores no style

  Rule: Anything can be drawn by hand

    Scenario: One shape drawn by hand, from More
      When I click "Orders"
      And I choose "sketch" for "look"
      Then "Orders" stores the style "look" "sketch"
      And "Orders" is drawn by hand
      And "Ledger" is drawn clean

    Scenario: The whole canvas drawn by hand, with crossed hatching
      When I open the details panel with nothing selected
      And I choose "sketch" for "look"
      And I choose "cross-hatch" for "fillStyle"
      Then the canvas stores the style "look" "sketch"
      And "Orders" is drawn by hand
      And "reads" is drawn by hand

    Scenario: A comic font
      When I click "Orders"
      And I choose "comic" for "font"
      Then "Orders" stores the style "font" "comic"

  Rule: Any colour can be picked, and is offered again

    Scenario: Pick an exact colour
      When I click "Orders"
      And I pick the exact colour "#ff8800" for "color"
      Then "Orders" stores the style "fillColor" "#ff8800"
      And "Orders" is filled with "#ff880029"

    Scenario: A colour this diagram uses is offered as a swatch
      When I click "Orders"
      And I pick the exact colour "#ff8800" for "color"
      And I click "Ledger"
      And I choose "#ff8800" for "color"
      Then "Ledger" stores the style "fillColor" "#ff8800"

  Rule: A line's two ends are picked from pictures

    Scenario: A diamond at the start and an open arrow at the end
      When I click the line "reads"
      And I choose "filled-diamond" for "startMarker"
      And I choose "open-arrow" for "endMarker"
      Then "reads" stores the style "startMarker" "filled-diamond"
      And "reads" stores the style "endMarker" "open-arrow"
      And "reads" is drawn with a mark at its start and its end

    Scenario: A hollow triangle, as "extends" is drawn on a class diagram
      When I click the line "reads"
      And I choose "triangle" for "endMarker"
      And I choose "diamond" for "startMarker"
      Then "reads" stores the style "endMarker" "triangle"
      And "reads" is drawn with a mark at its start and its end

    Scenario: A curved line, from the toolbar
      When I click the line "reads"
      And I drag the middle of the line up by 80
      And I click the line "reads"
      And I choose "curved" for "route"
      Then "reads" stores the style "route" "curved"
      And "reads" is drawn as a curve

    Scenario: A curved line drawn by hand
      Given I open the details panel with nothing selected
      And I choose "sketch" for "look"
      When I click the line "reads"
      And I drag the middle of the line up by 80
      And I click the line "reads"
      And I choose "curved" for "route"
      Then "reads" is drawn by hand

    Scenario: A line's label above the line, then below it
      When I click the line "reads"
      And I choose "above" for "labelPosition"
      Then "reads" stores the style "labelPosition" "above"
      And the label of "reads" is clear of the line, above it
      When I choose "below" for "labelPosition"
      Then the label of "reads" is clear of the line, below it

    Scenario: Swapping the ends
      When I click the line "reads"
      And I choose "filled-diamond" for "startMarker"
      And I swap the ends from the toolbar
      Then "reads" stores the style "startMarker" "arrow"
      And "reads" stores the style "endMarker" "filled-diamond"

    Scenario: No arrowhead at all
      When I click the line "reads"
      And I choose "none" for "endMarker"
      Then "reads" is drawn with no marks

  Rule: Several are styled together, each with what it takes

    Scenario: A colour goes to the shape and the line
      When I click "Orders"
      And I shift-click the line "reads"
      And I choose "green" for "color"
      Then "Orders" stores the style "fillColor" "green"
      And "reads" stores the style "lineColor" "green"

    Scenario: A fill goes to the shapes, not the line
      When I click "Orders"
      And I shift-click the line "reads"
      And I choose "solid" for "fillMode"
      Then "Orders" stores the style "fillMode" "solid"
      And "reads" stores no style

  Rule: The canvas has its paper and the look everything starts with

    Scenario: A grid instead of dots
      When I open the details panel with nothing selected
      And I choose "grid" for "background"
      Then the canvas stores the style "background" "grid"
      And the canvas is drawn on a grid

    Scenario: Plain paper
      When I open the details panel with nothing selected
      And I choose "plain" for "background"
      Then the canvas is drawn on plain paper

    Scenario: A colour for every shape on the canvas
      When I open the details panel with nothing selected
      And I choose "teal" for "fillColor"
      Then the canvas stores the style "fillColor" "teal"
      And "Orders" is filled with a teal
      And "Orders" stores no style

    Scenario: Every line starts with a circle
      When I open the details panel with nothing selected
      And I choose "circle" for "startMarker"
      Then the canvas stores the style "startMarker" "circle"
      And "reads" is drawn with a mark at its start and its end

    Scenario: Resetting a row hands it back to the app
      When I open the details panel with nothing selected
      And I choose "grid" for "background"
      And I reset the "Paper" row of the canvas style
      Then the canvas stores no style

    Scenario: A shape's own colour beats the canvas
      When I open the details panel with nothing selected
      And I choose "teal" for "fillColor"
      And I click "Orders"
      And I choose "blue" for "color"
      Then "Orders" is filled with a blue
      And "Ledger" is filled with a teal

  Rule: A downloaded picture shows the hand-drawn fonts

    Scenario: Comic labels are in the picture
      Given I open the details panel with nothing selected
      And I choose "comic" for "font"
      When I download the picture
      Then the picture shows its labels
