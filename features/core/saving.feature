Feature: Saving and opening a canvas
  A saved canvas is the canvas as JSON, with two things added: the format it was written in, and
  the version of every kind of shape it uses. The format number is what lets the model change
  later without losing anyone's diagrams: an older file is upgraded as it is opened.

  Background:
    Given an empty canvas
    And the plain shapes

  Rule: What is saved opens as it was

    Scenario: A canvas with shapes, a container, a group, a line and a property
      Given a "frame" called "AWS" at 0, 0, 400 wide and 300 high
      And a "rounded-box" called "API" at 40, 60 inside "AWS"
      And a "cylinder" called "DB" at 220, 60 inside "AWS"
      And a "sticky" called "Note" at 500, 0
      And there is an "arrow" called "reads" from "API" to "DB"
      And I bend "reads" through "190,40"
      And I set the "radius" of "API" to 16
      And I group "API, DB"
      When I save the canvas
      And I open what I saved
      Then the canvas is exactly as it was when I saved it
      And I am told nothing

    Scenario: The file says which format wrote it and which kinds it uses
      Given a "rectangle" called "Orders" at 0, 0
      And a "diamond" called "Paid?" at 200, 0
      And a "rectangle" called "Ship" at 400, 0
      When I save the canvas
      Then the file says it is format 4
      And the file lists the kinds "rectangle 1, diamond 1"

    Scenario: Undo history is not saved
      Given a "rectangle" called "Orders" at 0, 0
      And I move "Orders" by 10, 10
      And I undo
      When I save the canvas
      Then the file holds no history

    Scenario: A canvas that was opened can be edited and undone as usual
      Given a "rectangle" called "Orders" at 0, 0
      When I save the canvas
      And I open what I saved
      And I move "Orders" by 10, 10
      And I undo
      Then "Orders" is at 0, 0

  Rule: A file that is not a canvas is refused

    Scenario: Not JSON
      When I try to open a file that says "hello"
      Then the file is refused because "this is not a cistem canvas file"

    Scenario: JSON, but not a canvas
      When I try to open this file:
        """
        { "name": "something else", "items": [] }
        """
      Then the file is refused because "this is not a cistem canvas file"

    Scenario: A file from a newer cistem
      When I try to open this file:
        """
        { "formatVersion": 7, "id": "c", "shapes": [] }
        """
      Then the file is refused because "this file was saved by a newer cistem (format 7); this one reads up to format 4"

  Rule: An older file is upgraded, one format at a time

    Background:
      Given this cistem writes format 3
      And format 2 renamed a shape's "pos" to "location"
      And format 3 renamed a shape's "text" to "label"

    Scenario: A format 1 file goes through both upgrades
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "kind": "freeform", "shapes": [
          { "id": "Orders", "definition": "rectangle", "pos": { "x": 10, "y": 20 }, "size": { "width": 120, "height": 60 }, "text": "Orders" } ] }
        """
      Then "Orders" is at 10, 20
      And I am told "upgraded from format 1 to 3"

    Scenario: A format 2 file only needs the second
      When I open this file:
        """
        { "formatVersion": 2, "id": "c", "kind": "freeform", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 10, "y": 20 }, "size": { "width": 120, "height": 60 }, "text": "Orders" } ] }
        """
      Then "Orders" is at 10, 20
      And I am told "upgraded from format 2 to 3"

    Scenario: A file already in the current format is left alone
      When I open this file:
        """
        { "formatVersion": 3, "id": "c", "kind": "freeform", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 10, "y": 20 }, "size": { "width": 120, "height": 60 }, "label": "Orders" } ] }
        """
      Then I am told nothing

  Rule: Format 2 gave lines a route (straight, curved or elbow) in place of a yes-or-no "curved"

    Scenario: A curved line from a format 1 file is still curved
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "reads", "definition": "arrow", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [],
            "startLocation": { "x": 0, "y": 0 }, "endLocation": { "x": 100, "y": 50 }, "style": { "curved": true } },
          { "id": "calls", "definition": "arrow", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [],
            "startLocation": { "x": 0, "y": 80 }, "endLocation": { "x": 100, "y": 130 }, "style": { "curved": false, "lineWidth": "thick" } } ] }
        """
      Then the "route" of "reads" is drawn "curved", from the shape itself
      And the "route" of "calls" is drawn "straight", from the app
      And the "lineWidth" of "calls" is drawn "thick", from the shape itself
      And I am told "upgraded from format 1 to 4"

  Rule: Format 3 lets a line's end float, and every end from an older file does

    Scenario: A line from a format 2 file follows its shapes round
      When I open this file:
        """
        { "formatVersion": 2, "id": "c", "kind": "freeform", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 } },
          { "id": "Ledger", "definition": "rectangle", "location": { "x": 0, "y": 300 }, "size": { "width": 120, "height": 60 } },
          { "id": "reads", "definition": "arrow", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [],
            "start": { "shape": "Orders", "surface": "right", "position": 0.5 }, "end": { "shape": "Ledger", "surface": "left", "position": 0.5 } } ] }
        """
      Then "reads" runs from 60, 60 to 60, 300
      And I am told "upgraded from format 2 to 4"

  Rule: Format 4 has a canvas name its kind, and every canvas from an older file is free-form

    Scenario: A format 3 file opens as a free-form canvas
      When I open this file:
        """
        { "formatVersion": 3, "id": "c", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 10, "y": 20 }, "size": { "width": 120, "height": 60 } } ] }
        """
      Then the canvas is of the kind "freeform"
      And I am told "upgraded from format 3 to 4"

    Scenario: A canvas that names another kind keeps it
      When I open this file:
        """
        { "formatVersion": 4, "id": "c", "kind": "system", "shapes": [] }
        """
      Then the canvas is of the kind "system"

  Rule: What this version does not understand is kept, not thrown away

    Scenario: Extra fields survive being opened and saved again
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "theme": "blueprint", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 }, "rotation": 45 } ] }
        """
      And I move "Orders" by 10, 10
      Then "Orders" still has its "rotation" of 45
      And what I save still has "theme" set to "blueprint"

  Rule: A canvas with something wrong in it still opens, and can still be worked on

    Scenario: A kind of shape this cistem does not have
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "kinds": { "rectangle": 1, "hologram": 3 }, "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 } },
          { "id": "Mystery", "definition": "hologram", "location": { "x": 300, "y": 0 }, "size": { "width": 120, "height": 60 } } ] }
        """
      Then the canvas has 2 shapes
      And I am told '"hologram" is not a kind of shape'

    Scenario: The rest of that canvas can be edited
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "kind": "freeform", "shapes": [
          { "id": "Orders", "definition": "rectangle", "location": { "x": 0, "y": 0 }, "size": { "width": 120, "height": 60 } },
          { "id": "Mystery", "definition": "hologram", "location": { "x": 300, "y": 0 }, "size": { "width": 120, "height": 60 } } ] }
        """
      And I move "Orders" by 10, 10
      And I move "Mystery" by 0, 50
      Then "Orders" is at 10, 10
      And "Mystery" is at 300, 50

    Scenario: The thing that is wrong can be removed
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "Mystery", "definition": "hologram", "location": { "x": 300, "y": 0 }, "size": { "width": 120, "height": 60 } } ] }
        """
      And I delete "Mystery"
      Then the canvas has 0 shapes

    Scenario: But an edit still cannot add a new mistake
      When I open this file:
        """
        { "formatVersion": 1, "id": "c", "shapes": [
          { "id": "Mystery", "definition": "hologram", "location": { "x": 300, "y": 0 }, "size": { "width": 120, "height": 60 } } ] }
        """
      And I try to add a "unicorn" called "Another" at 0, 0
      Then the edit is refused because '"unicorn" is not a kind of shape'

    Scenario: A kind of shape that has changed since the file was saved
      Given a "rectangle" called "Orders" at 0, 0
      And I save the canvas
      And the kind of shape "rectangle" is now at version 2
      When I open what I saved
      Then I am told '"Rectangle" has changed since this was saved (version 1 then, 2 now)'
      And "Orders" is at 0, 0
