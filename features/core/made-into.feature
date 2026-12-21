Feature: One shape made into another, said as edits
  A tool that works out what a shape should be (a panel that changed one field, a layout that placed it) says so
  to the core as edits, like every other change: each is checked by the rules and is part of an undo step.
  The edits are the fewest that turn the shape as it is into the shape as it should be.

  Background:
    Given an empty canvas
    And the plain shapes
    And the kind of shape "Kafka topic" with these properties:
      | name       | type   | default |
      | partitions | number | 6       |
      | topic      | text   |         |
      | tables     | json   |         |
    And a "Kafka topic" called "Events" at 400, 300
    And a "frame" called "Zone" at 0, 0
    And a "rectangle" called "Orders" at 20, 40
    And a "rectangle" called "Ship" at 220, 40
    And I join "Orders" to "Ship" with an "arrow" called "flow"

  Rule: Only what differs is said

    Scenario: Nothing differs
      When "Orders" is made into:
        """
        {}
        """
      Then that is said as ""

    Scenario: A label
      When "Orders" is made into:
        """
        { "label": "Billing" }
        """
      Then that is said as "setLabel"
      And "Orders" holds:
        """
        { "label": "Billing" }
        """

    Scenario: One property of several
      Given I set the "topic" of "Events" to "payments"
      And I set the "partitions" of "Events" to 12
      When "Events" is made into:
        """
        { "properties": { "topic": "payments", "partitions": 24 } }
        """
      Then that is said as "setProperty"
      And "Events" holds:
        """
        { "properties": { "topic": "payments", "partitions": 24 } }
        """

    Scenario: A property that is no longer there is cleared
      Given I set the "topic" of "Events" to "payments"
      And I set the "partitions" of "Events" to 12
      When "Events" is made into:
        """
        { "properties": { "partitions": 12 } }
        """
      Then that is said as "setProperty"
      And "Events" holds:
        """
        { "properties": { "partitions": 12 } }
        """

    Scenario: A list held in a property is set whole
      When "Events" is made into:
        """
        { "properties": { "tables": [{ "name": "orders", "columns": [{ "name": "id" }] }] } }
        """
      Then that is said as "setProperty"

    Scenario: Style: what changed, and what went
      Given I set the style of "Orders" to "fillColor: violet, lineDash: dashed"
      When "Orders" is made into:
        """
        { "style": { "fillColor": "amber" } }
        """
      Then that is said as "setStyle"
      And "Orders" holds:
        """
        { "style": { "fillColor": "amber" } }
        """

  Rule: Where it is, how big, and what it is inside

    Scenario: Moved
      When "Orders" is made into:
        """
        { "location": { "x": 60, "y": 90 } }
        """
      Then that is said as "move"
      And "Orders" is at 60, 90

    Scenario: A container that moves carries what is inside it, as when it is dragged
      Given I put "Orders" inside "Zone"
      When "Zone" is made into:
        """
        { "location": { "x": 100, "y": 100 } }
        """
      Then "Orders" is at 120, 140

    Scenario: Resized, and moved by that
      When "Orders" is made into:
        """
        { "location": { "x": 10, "y": 40 }, "size": { "width": 300, "height": 80 } }
        """
      Then that is said as "resize"
      And "Orders" holds:
        """
        { "location": { "x": 10, "y": 40 }, "size": { "width": 300, "height": 80 } }
        """

    Scenario: Put inside a container, and taken out
      When "Orders" is made into:
        """
        { "parent": "Zone" }
        """
      Then that is said as "setParent"
      And "Orders" is inside "Zone"
      When "Orders" is made into:
        """
        { "parent": null }
        """
      Then "Orders" is not inside anything

  Rule: A line

    Scenario: An end joined to another shape
      Given a "diamond" called "Paid?" at 600, 40
      When "flow" is made into:
        """
        { "end": { "shape": "Paid?" } }
        """
      Then that is said as "setEnd"
      And "flow" holds:
        """
        { "end": { "shape": "Paid?" } }
        """

    Scenario: The text at an end, and the label
      When "flow" is made into:
        """
        { "label": "ships", "endLabel": "0..*" }
        """
      Then that is said as "setLabel, setEndLabel"

  Rule: The edits are checked like any others

    Scenario: A shape cannot be made into another shape
      When "Orders" is made into:
        """
        { "definition": "diamond" }
        """
      Then the edit is refused because "\"Orders\" cannot be made into another shape"

    Scenario: All of it is one undo step
      When "Orders" is made into:
        """
        { "label": "Billing", "location": { "x": 60, "y": 90 }, "style": { "fillColor": "amber" } }
        """
      And I undo
      Then "Orders" holds:
        """
        { "location": { "x": 20, "y": 40 } }
        """
