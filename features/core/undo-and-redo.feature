Feature: Undo and redo
  The editor keeps every earlier version of the canvas. Undo goes back one version, redo goes
  forward again. Making a new change after an undo throws away what could have been redone.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"

  Scenario: Undo an add
    When I add a "rectangle" called "Orders" at 100, 50
    And I undo
    Then the canvas has 0 shapes

  Scenario: Undo a move
    Given a "rectangle" called "Orders" at 100, 50
    When I move "Orders" by 20, 20
    And I undo
    Then "Orders" is at 100, 50

  Scenario: Undo a delete brings the shape back as it was
    Given a "rectangle" called "Orders" at 100, 50
    And I resize "Orders" to 200 by 80
    When I delete "Orders"
    And I undo
    Then "Orders" is at 100, 50
    And "Orders" is 200 wide and 80 high

  Scenario: Redo after undo
    Given a "rectangle" called "Orders" at 100, 50
    When I move "Orders" by 20, 20
    And I undo
    And I redo
    Then "Orders" is at 120, 70

  Scenario: Undo several steps, one at a time
    When I add a "rectangle" called "Orders" at 0, 0
    And I move "Orders" by 10, 0
    And I move "Orders" by 10, 0
    And I undo
    Then "Orders" is at 10, 0
    When I undo
    Then "Orders" is at 0, 0
    When I undo
    Then the canvas has 0 shapes

  Scenario: A new change after an undo clears redo
    Given a "rectangle" called "Orders" at 100, 50
    When I move "Orders" by 20, 20
    And I undo
    And I move "Orders" by 0, 5
    And I redo
    Then "Orders" is at 100, 55

  Scenario: Nothing to undo
    When I undo
    Then the canvas has 0 shapes

  Scenario: Nothing to redo
    Given a "rectangle" called "Orders" at 100, 50
    When I redo
    Then "Orders" is at 100, 50

  Scenario: A refused edit is not a step in the history
    Given a "rectangle" called "Orders" at 100, 50
    When I try to move "Ghost" by 10, 10
    And I undo
    Then the canvas has 0 shapes
