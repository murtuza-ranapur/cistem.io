Feature: Elbow lines
  A line can run straight, curved or elbow. An elbow line is level and upright stretches with
  rounded corners, and it finds its own way: it leaves each shape square to the side it is
  attached to, goes round whatever is in between, and finds a new way when things move.
  Bends you add by hand are kept: the line finds its way from each one to the next.

  Background:
    Given a free-form diagram with "Orders" at 0, 100, "Cache" at 250, 80 and "Ledger" at 500, 100
    And I draw a line from the right of "Orders" to "Ledger"
    And I click empty canvas

  Rule: An elbow line goes round what is in its way

    Scenario: A straight line cuts through; an elbow line goes round
      Then the line passes through "Cache"
      When I select the line
      And I choose "elbow" for "route"
      Then the line stores the route "elbow"
      And the line keeps clear of "Cache"
      And the line has corners

    Scenario: With nothing in the way it runs straight across
      Given I drag "Cache" by 0, -260
      When I select the line
      And I choose "elbow" for "route"
      Then the line has no corners

  Rule: An arrowhead has room before the corner

    Scenario: Coming round under a shape, the line runs straight into its arrowhead
      When I open this file:
        """
        { "version": 4, "kind": "freeform", "meta": { "title": "Arrowhead" }, "layout": {}, "model": { "formatVersion": 3, "id": "c", "shapes": [
          { "id": "a", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 }, "label": "Orders" },
          { "id": "b", "definition": "rectangle", "location": { "x": 300, "y": 0 }, "size": { "width": 120, "height": 60 }, "label": "Ledger" },
          { "id": "l", "definition": "arrow", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [], "style": { "route": "elbow" },
            "start": { "shape": "a", "surface": "right" }, "end": { "shape": "b", "surface": "bottom" } } ] } }
        """
      Then the line runs straight into its arrowhead

  Rule: An elbow line finds a new way when things move

    Scenario: A shape is dragged into its way, and out again
      Given I drag "Cache" by 0, -260
      And I select the line
      And I choose "elbow" for "route"
      When I drag "Cache" by 0, 260
      Then the line keeps clear of "Cache"
      And the line has corners
      When I drag "Cache" by 0, -260
      Then the line has no corners

    Scenario: The shape it is attached to moves
      Given I select the line
      And I choose "elbow" for "route"
      When I drag "Ledger" by 0, 200
      Then the line keeps clear of "Cache"
      And the line is drawn up to "Ledger"

  Rule: A bend added by hand is kept

    Scenario: The line goes through the bend, and still round the shape
      Given I select the line
      And I choose "elbow" for "route"
      When I drag the middle of the line up by 120
      Then the line has 1 bend
      And the line keeps clear of "Cache"
      And the line has corners

  Rule: A whole canvas can use elbow lines

    Scenario: Set it once, in the canvas settings
      When I open the details panel with nothing selected
      And I choose "elbow" for "route"
      Then the line keeps clear of "Cache"
      And the line has corners
