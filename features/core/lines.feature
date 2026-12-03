Feature: Lines
  A line is a shape, so it can be labelled, grouped, deleted and undone like any other. What makes
  it a line is its two ends. Each end is either attached to a shape, at a spot on one of its sides,
  or free at a place on the canvas. An attached end has no coordinates of its own: it is wherever
  the shape is.

  Shapes here are 120 wide and 60 high, so the middle of the right side of a shape at 0, 0
  is 120, 30.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"
    And the kind of shape "environment", which can contain other shapes
    And the kind of shape "sticky", which cannot be connected to
    And the kind of line "arrow"
    And a "rectangle" called "Orders" at 0, 0
    And a "diamond" called "Paid?" at 300, 0
    And a "rectangle" called "Ship" at 300, 200

  Rule: A line joins two shapes, and follows them

    Scenario: Draw a line between two shapes
      When I draw an "arrow" called "check" from "Orders" to "Paid?"
      Then the start of "check" is attached to "Orders"
      And the end of "check" is attached to "Paid?"
      And "check" runs from 120, 30 to 300, 30

    Scenario: A line can leave and arrive on any side
      When I draw an "arrow" called "then" from the bottom of "Paid?" to the top of "Ship"
      Then "then" runs from 360, 60 to 360, 200

    Scenario: An end can sit anywhere along a side
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I attach the end of "check" to the top of "Paid?", 0.25 of the way along
      Then "check" runs from 120, 30 to 330, 0

    Scenario: Moving a shape takes the line's end with it
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I move "Paid?" by 100, 50
      Then "check" runs from 120, 30 to 400, 80

    Scenario: Resizing a shape takes the line's end with it
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I resize "Orders" to 200 by 100
      Then "check" runs from 200, 50 to 300, 30

    Scenario: Both ends on the same shape
      When I draw an "arrow" called "retry" from the top of "Orders" to the right of "Orders"
      Then the start of "retry" is attached to "Orders"
      And the end of "retry" is attached to "Orders"

    Scenario: Two lines between the same two shapes
      When I draw an "arrow" called "ask" from "Orders" to "Paid?"
      And I draw an "arrow" called "answer" from the left of "Paid?" to the right of "Orders"
      Then the canvas has 5 shapes

    Scenario: A line between two containers
      Given an "environment" called "AWS" at 0, 400
      And an "environment" called "GCP" at 300, 400
      When I draw an "arrow" called "peering" from "AWS" to "GCP"
      Then "peering" runs from 120, 430 to 300, 430

  Rule: An end does not have to be attached

    Scenario: A line from a shape to empty canvas
      When I draw an "arrow" called "out" from "Orders" to 200, 150
      Then the start of "out" is attached to "Orders"
      And the end of "out" is free at 200, 150

    Scenario: A line from empty canvas to a shape
      When I draw an "arrow" called "in" from -100, 30 to "Orders"
      Then the start of "in" is free at -100, 30
      And the end of "in" is attached to "Orders"

    Scenario: A line attached to nothing
      When I draw an "arrow" called "axis" from 0, 500 to 600, 500
      Then "axis" runs from 0, 500 to 600, 500

    Scenario: Pull an end off its shape
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I pull the end of "check" off to 250, 120
      Then the end of "check" is free at 250, 120
      And the start of "check" is attached to "Orders"

    Scenario: Attach a free end to a shape
      Given there is an "arrow" called "out" from "Orders" to 200, 150
      When I attach the end of "out" to "Ship"
      Then the end of "out" is attached to "Ship"
      And "out" runs from 120, 30 to 300, 230

    Scenario: A free end stays where it is when the shape at the other end moves
      Given there is an "arrow" called "out" from "Orders" to 200, 150
      When I move "Orders" by 0, 100
      Then "out" runs from 120, 130 to 200, 150

    Scenario: Moving a line moves its free ends and leaves its attached ends on their shapes
      Given there is an "arrow" called "out" from "Orders" to 200, 150
      When I move "out" by 50, 50
      Then "out" runs from 120, 30 to 250, 200
      And "Orders" is at 0, 0

  Rule: A line can bend

    Scenario: A line is straight until it is bent
      When I draw an "arrow" called "check" from "Orders" to "Paid?"
      Then "check" has no bends

    Scenario: Bend a line around something
      Given there is an "arrow" called "loop" from the bottom of "Ship" to the bottom of "Orders"
      When I bend "loop" through "360,320 60,320"
      Then "loop" is drawn through "360,260 360,320 60,320 60,60"

    Scenario: Straighten a line
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      And I bend "check" through "200,-40"
      When I straighten "check"
      Then "check" has no bends

    Scenario: Moving a line moves its bends
      Given there is an "arrow" called "axis" from 0, 500 to 600, 500
      And I bend "axis" through "300,450"
      When I move "axis" by 10, 10
      Then "axis" is drawn through "10,510 310,460 610,510"

    Scenario: A bent line keeps its shape when both of its shapes move together
      Given an "environment" called "AWS" at -20, -20
      And I put "Orders" inside "AWS"
      And I put "Paid?" inside "AWS"
      And there is an "arrow" called "check" from "Orders" to "Paid?"
      And I bend "check" through "200,-10"
      When I move "AWS" by 100, 100
      Then "check" is drawn through "220,130 300,90 400,130"

    Scenario: Bends stay where they are when only one of the line's shapes moves
      # Open on the design notes: whether a bend should follow. For now it is left alone.
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      And I bend "check" through "200,-40"
      When I move "Paid?" by 0, 100
      Then "check" bends through "200,-40"

  Rule: Deleting a shape frees the lines on it; a line that loses its last attachment goes too

    Scenario: The line stays, and its freed end keeps its place
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I delete "Paid?"
      Then the start of "check" is attached to "Orders"
      And the end of "check" is free at 300, 30
      And "check" runs from 120, 30 to 300, 30

    Scenario: Deleting the second shape deletes the line
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I delete "Paid?"
      And I delete "Orders"
      Then there is no shape called "check"

    Scenario: A line attached at one end goes with its shape
      Given there is an "arrow" called "out" from "Orders" to 200, 150
      When I delete "Orders"
      Then there is no shape called "out"

    Scenario: A line that was never attached is left alone
      Given there is an "arrow" called "axis" from 0, 500 to 600, 500
      When I delete "Orders"
      Then "axis" runs from 0, 500 to 600, 500

    Scenario: A line with both ends on the deleted shape goes with it
      Given there is an "arrow" called "retry" from the top of "Orders" to the right of "Orders"
      When I delete "Orders"
      Then there is no shape called "retry"

    Scenario: Deleting a container with its contents frees the lines that reached inside
      Given an "environment" called "AWS" at -20, -20
      And I put "Orders" inside "AWS"
      And there is an "arrow" called "check" from "Orders" to "Paid?"
      When I delete "AWS" and everything inside it
      Then the start of "check" is free at 120, 30
      And the end of "check" is attached to "Paid?"

    Scenario: One undo brings back the shape and reattaches its lines
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      And there is an "arrow" called "out" from "Paid?" to 600, 30
      When I delete "Paid?"
      And I undo
      Then the end of "check" is attached to "Paid?"
      And the start of "out" is attached to "Paid?"

    Scenario: Deleting a line leaves its shapes alone
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I delete "check"
      Then the canvas has 3 shapes

  Rule: A line attaches only to a shape that exists and allows it, and never to a line

    Scenario: A shape that cannot be connected to
      Given a "sticky" called "Note" at 0, 300
      When I try to draw an "arrow" called "see" from "Orders" to "Note"
      Then the edit is refused because '"Note" cannot be connected to'
      And there is no shape called "see"

    Scenario: A line cannot be attached to another line
      Given there is an "arrow" called "check" from "Orders" to "Paid?"
      When I try to draw an "arrow" called "branch" from "check" to "Ship"
      Then the edit is refused because '"check" cannot be connected to'

    Scenario: A line cannot be attached to itself
      Given there is an "arrow" called "out" from "Orders" to 200, 150
      When I try to attach the end of "out" to "out"
      Then the edit is refused because '"out" cannot be attached to itself'
      And the end of "out" is free at 200, 150

    Scenario: A shape that is not there
      When I try to draw an "arrow" called "check" from "Orders" to "Ghost"
      Then the edit is refused because 'there is no shape called "Ghost" to attach "check" to'

    Scenario: An end with nowhere to be
      When I try to draw an "arrow" called "check" from "Orders" to nowhere
      Then the edit is refused because 'the end of "check" must be attached to a shape or have a place'

    Scenario: A spot that is off the side
      When I try to draw an "arrow" called "check" from "Orders" to a point 1.5 along the left of "Paid?"
      Then the edit is refused because 'a line attaches between 0 and 1 along a side'

    Scenario: Bending something that is not a line
      When I try to bend "Orders" through "10,10"
      Then the edit is refused because '"Orders" is not a line'

  Rule: An end attached without a side floats to whichever side faces the rest of the line

    Background:
      Given a "rectangle" called "Ledger" at 300, 0
      And I join "Orders" to "Ledger" with an "arrow" called "reads"

    Scenario: Side by side, it runs between the facing sides
      Then "reads" runs from 120, 30 to 300, 30

    Scenario: The shape moves below, and both ends follow
      When I move "Ledger" by -300, 300
      Then "reads" runs from 60, 60 to 60, 300

    Scenario: The shape moves to the other side, and the ends swap sides
      When I move "Ledger" by -600, 0
      Then "reads" runs from 0, 30 to -180, 30

    Scenario: Diagonal: across the wider gap
      When I move "Ledger" by 0, 100
      Then "reads" runs from 120, 30 to 300, 130

    Scenario: A bend added by hand: each end faces the bend, not the other shape
      When I bend "reads" through "60,120"
      Then "reads" runs from 60, 60 to 300, 30

    Scenario: To a free end: it faces the end's place
      When I pull the end of "reads" off to 60, 400
      Then "reads" runs from 60, 60 to 60, 400

    Scenario: An end given a side stays on it
      When I attach the end of "reads" to the top of "Ledger", 0.5 of the way along
      And I move "Ledger" by -300, 300
      Then "reads" runs from 60, 60 to 60, 300

    Scenario: An end given a side keeps it even when it faces away
      When I attach the start of "reads" to the left of "Orders", 0.5 of the way along
      Then "reads" runs from 0, 30 to 300, 30

    Scenario: Nothing about the side is saved
      Then the start of "reads" has no side of its own

