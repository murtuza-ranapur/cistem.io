Feature: Free-form diagrams in the app
  A fourth kind of diagram, drawn from the core model. These scenarios drive the real app in a
  browser: what is checked here is that the screen and the model agree. The rules themselves
  are covered, in far more detail, by the features under core/.

  Background:
    Given I start a free-form diagram

  Scenario: The palette offers what a free-form canvas lists, in that order
    Then the palette offers "rectangle, rounded-box, ellipse, circle, diamond, triangle, hexagon, cylinder, document, block-arrow, frame, text, arrow, image, pill, parallelogram, trapezoid, predefined-process, stored-data, display, off-page, multi-document, chevron, person, cloud, queue, server, browser, mobile, folder, file, callout, brace, milestone, divider, pentagon, octagon, star, cross, two-way-arrow"

  Scenario: A shape is found by another word for it
    When I search the palette for "database"
    Then the palette finds "cylinder"

  Scenario: A new diagram is empty and says so
    Then the canvas says it is empty
    And I see 0 shapes

  Scenario: Add a shape and label it straight away
    When I add a rectangle and label it "Orders"
    Then I see 1 shape
    And I see a shape labelled "Orders"

  Scenario: The label field in the panel looks like a field
    Given I add a rectangle and label it "Orders"
    When I select "Orders"
    Then the label field in the panel has a rounded border and room round its text

  Scenario: Every plain shape can be added
    When I add a rectangle and label it "one"
    And I add a "rounded box" and label it "two"
    And I add an ellipse and label it "three"
    And I add a diamond and label it "four"
    And I add a hexagon and label it "five"
    And I add a cylinder and label it "six"
    And I add a document and label it "seven"
    And I add a frame
    Then I see 8 shapes

  Scenario: A shape from each heading of the palette can be added
    When I add a pill and label it "Start"
    And I add a person and label it "Customer"
    And I add a cloud and label it "Internet"
    And I add a callout and label it "Look here"
    And I add a divider and label it "Phase two"
    And I add a star and label it "Key"
    And I add a circle and label it "A"
    Then I see 7 shapes
    And the diagram is saved in this browser as a free-form canvas with 7 shapes

  Scenario: A flowchart shape is found by what it is for
    When I search the palette for "terminator"
    Then the palette finds "pill"

  Scenario: A thing is found by another word for it
    When I search the palette for "internet"
    Then the palette finds "cloud"

  Scenario: A line onto a triangle ends on its sloping side, not on the empty edge of its box
    Given a free-form canvas with a triangle at 200, 100 and a line onto its left side
    Then the line ends at 224, 140

  Scenario: A divider is taken hold of anywhere in its box
    Given I add a divider and label it "Phase two"
    When I drag the divider "Phase two" from just below its line by 80, 40
    Then the divider "Phase two" has moved right and down

  Scenario: New shapes are not dropped on top of each other
    When I add a rectangle and label it "Orders"
    And I add a rectangle and label it "Payments"
    Then "Orders" does not overlap "Payments"

  Scenario: Drag a shape, then undo and redo the drag as one step
    Given I add a rectangle and label it "Orders"
    When I drag "Orders" by 160, 96
    Then "Orders" has moved right and down
    When I undo
    Then "Orders" is back where it was
    When I redo
    Then "Orders" has moved right and down

  Scenario: A long label wraps, and the shape grows taller to fit it
    Given I add a rectangle and label it "Orders"
    When I add a rectangle and label it "A rectangle with a much longer label"
    Then the label of "A rectangle" is drawn in more than 1 line
    And "A rectangle" is taller than "Orders"

  Scenario: Double-click a shape to change its label
    Given I add a rectangle and label it "Orders"
    When I double-click "Orders" and type "Payments"
    Then I see a shape labelled "Payments"
    And I see no shape labelled "Orders"

  Scenario: The panel shows the selected shape and can change its label
    Given I add a diamond and label it "Paid?"
    When I select "Paid?"
    Then the panel shows "Diamond"
    When I change its label in the panel to "In stock?"
    Then I see a shape labelled "In stock?"

  Scenario: Delete a shape, and undo brings it back
    Given I add a rectangle and label it "Orders"
    When I select "Orders"
    And I press Delete
    Then I see 0 shapes
    When I undo
    Then I see a shape labelled "Orders"

  Scenario: Bring a shape to the front
    Given I add a rectangle and label it "Under"
    And I add a rectangle and label it "Over"
    When I select "Under"
    And I choose "Bring to front" in the panel
    Then the shapes from back to front are "Over, Under"

  Scenario: The diagram is saved in this browser and is there after a reload
    Given I add a rectangle and label it "Orders"
    And I add a cylinder and label it "Orders DB"
    Then the diagram is saved in this browser as a free-form canvas with 2 shapes
    When I reload the page
    Then I see 2 shapes
    And I see a shape labelled "Orders DB"

  Scenario: A file holding a kind of shape this app does not have still opens
    When I open this file:
      """
      { "version": 4, "kind": "freeform", "meta": { "title": "From elsewhere" }, "layout": {},
        "model": { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "a", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 }, "label": "Known" },
          { "id": "b", "definition": "hologram", "location": { "x": 200, "y": 0 }, "size": { "width": 120, "height": 60 }, "label": "Mystery" } ] } }
      """
    Then I see 2 shapes
    And I see a shape labelled "Mystery"
    When I drag "Known" by 60, 120
    Then "Known" has moved right and down
