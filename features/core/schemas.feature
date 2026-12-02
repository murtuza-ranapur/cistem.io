Feature: Checking files and edits against their schemas
  Each part of the model has a schema: what it must look like. Opening a file checks it against
  them, and every edit's values are checked against its command's schema before anything changes.
  The same schemas export as JSON Schema, so the server and Claude's tools check edits the same way.

  Background:
    Given an empty canvas
    And the plain shapes

  Rule: A damaged file is refused, saying which shape and which field

    Scenario: A size that isn't a number
      When I try to open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": "wide", "height": 60 } } ] }
        """
      Then the file is refused because 'this file is damaged: shape "Orders": size.width must be a number'

    Scenario: A shape with no location
      When I try to open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "Orders", "definition": "rectangle", "size": { "width": 120, "height": 60 } } ] }
        """
      Then the file is refused because 'this file is damaged: shape "Orders": location is missing'

    Scenario: A shape with no id is named by its place
      When I try to open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 } } ] }
        """
      Then the file is refused because 'this file is damaged: shape 1: id is missing'

    Scenario: A line attached to a side that doesn't exist
      When I try to open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "reads", "definition": "arrow", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 },
            "start": { "shape": "API", "surface": "middle", "position": 0.5 }, "endLocation": { "x": 100, "y": 0 }, "bends": [] } ] }
        """
      Then the file is refused because 'this file is damaged: shape "reads": start.surface must be one of left, right, top, bottom'

  Rule: An edit with wrong values is refused before anything changes

    Background:
      Given a "rectangle" called "Orders" at 0, 0

    Scenario: A value of the wrong type
      When I try the edit "move" on "Orders" with:
        """
        { "dx": "ten", "dy": 0 }
        """
      Then the edit is refused because 'the "move" edit: dx must be a number'
      And "Orders" is at 0, 0

    Scenario: A value that is missing
      When I try the edit "resize" on "Orders" with:
        """
        { "width": 200 }
        """
      Then the edit is refused because 'the "resize" edit: height is missing'

    Scenario: A value that isn't one of the choices
      When I try the edit "reorder" on "Orders" with:
        """
        { "to": "top" }
        """
      Then the edit is refused because 'the "reorder" edit: to must be one of front, back, forward, backward'

  Rule: Every command and every kind's properties can be given as JSON Schema

    Scenario: Every command describes its values
      Then every command has a JSON Schema for its values
      And the JSON Schema of the "move" edit requires "dx, dy"
      And the JSON Schema of the "reorder" edit allows "to" to be "front, back, forward, backward"

    Scenario: A kind's properties as JSON Schema
      Then the JSON Schema of the properties of "rounded-box" says "radius" is a "number"
