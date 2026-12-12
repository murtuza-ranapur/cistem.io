Feature: Working with a finger
  One finger has to do two jobs on a phone: move things, and move the view. What is selected decides.
  A drag that starts on something selected moves it; any other drag moves the view. Two fingers
  always move and zoom the view. A mouse works as it always has.

  Background:
    Given I am on a phone
    And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

  Rule: A tap selects

    Scenario: Tap a shape, then tap empty canvas
      When I tap "Orders"
      Then the selection is "Orders"
      When I tap empty canvas
      Then nothing is selected

    Scenario: A finger that wobbles a little is still a tap
      When I press "Orders" and my finger slips 5 pixels
      Then the selection is "Orders"
      And "Orders" has not moved
      And the view has not moved

  Rule: A drag moves what is selected; any other drag moves the view

    Scenario: Dragging a shape that is not selected moves the view
      When I drag my finger from "Orders" by 60, 90
      Then the view has moved
      And "Orders" has not moved
      And nothing is selected

    Scenario: Dragging a selected shape moves the shape
      Given I tap "Orders"
      When I drag my finger from "Orders" by 60, 90
      Then "Orders" has moved
      And the view has not moved

    Scenario: Dragging empty canvas moves the view, whatever is selected
      Given I tap "Orders"
      When I drag my finger from empty canvas by 60, 90
      Then the view has moved
      And "Orders" has not moved
      And the selection is "Orders"

  Rule: Press and hold picks a shape up

    Scenario: Hold a shape, then drag: it is selected and moves in one go
      When I press and hold "Orders", then drag by 60, 90
      Then the selection is "Orders"
      And "Orders" has moved
      And the view has not moved

    Scenario: Hold empty canvas, then drag: a selection box
      When I press and hold empty canvas, then drag across "Orders" and "Ledger"
      Then the selection is "Orders, Ledger"
      And the view has not moved

  Rule: Two fingers always move and zoom the view

    Scenario: Two fingers on a selected shape still move the view
      Given I tap "Orders"
      When I drag two fingers from "Orders" by 50, 70
      Then the view has moved
      And "Orders" has not moved

    Scenario: Spreading two fingers zooms in
      When I spread two fingers apart
      Then the view is zoomed in

  Rule: A finger beside a handle takes the handle

    Scenario: Resizing from just beside the corner
      Given I tap "Orders"
      When I drag my finger from 12 pixels outside the bottom right corner of "Orders" by 40, 30
      Then "Orders" is wider than it was
      And the view has not moved
