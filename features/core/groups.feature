Feature: Grouping shapes
  Shapes in the same group move together. A group is only a shared id on its shapes: there is
  nothing else to keep in step. A shape is in one group at most.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"
    And the kind of shape "environment", which can contain other shapes
    And a "rectangle" called "Orders" at 0, 0
    And a "diamond" called "Paid?" at 200, 0
    And a "rectangle" called "Ship" at 400, 0

  Scenario: Group two shapes
    When I group "Orders, Paid?"
    Then "Orders" and "Paid?" are in the same group
    And "Ship" is not in a group

  Scenario: Moving one shape of a group moves the whole group
    Given I group "Orders, Paid?"
    When I move "Orders" by 10, 20
    Then "Orders" is at 10, 20
    And "Paid?" is at 210, 20
    And "Ship" is at 400, 0

  Scenario: It does not matter which shape of the group is moved
    Given I group "Orders, Paid?"
    When I move "Paid?" by -50, 0
    Then "Orders" is at -50, 0
    And "Paid?" is at 150, 0

  Scenario: One shape of a group can be moved on its own
    Given I group "Orders, Paid?"
    When I move "Orders" by 10, 20 on its own
    Then "Orders" is at 10, 20
    And "Paid?" is at 200, 0
    And "Orders" and "Paid?" are in the same group

  Scenario: A frame moved on its own out of a group still brings what is inside it
    Given an "environment" called "AWS" at 0, 200
    And a "rectangle" called "API" at 40, 240 inside "AWS"
    And I group "Orders, AWS"
    When I move "AWS" by 100, 0 on its own
    Then "API" is at 140, 240
    And "Orders" is at 0, 0

  Scenario: Ungroup
    Given I group "Orders, Paid?"
    When I ungroup "Orders"
    Then "Orders" is not in a group
    And "Paid?" is not in a group

  Scenario: After ungrouping, shapes move on their own again
    Given I group "Orders, Paid?"
    And I ungroup "Orders"
    When I move "Orders" by 10, 0
    Then "Paid?" is at 200, 0

  Scenario: Grouping a shape that is already in a group moves it to the new group
    Given I group "Orders, Paid?"
    When I group "Paid?, Ship"
    Then "Paid?" and "Ship" are in the same group
    And "Orders" and "Paid?" are not in the same group

  Scenario: Deleting one shape leaves the rest of the group together
    Given I group "Orders, Paid?, Ship"
    When I delete "Paid?"
    And I move "Orders" by 5, 5
    Then "Ship" is at 405, 5

  Scenario: A grouped container still brings what is inside it
    Given an "environment" called "AWS" at 0, 200
    And a "rectangle" called "API" at 40, 240 inside "AWS"
    And I group "Orders, AWS"
    When I move "Orders" by 100, 0
    Then "AWS" is at 100, 200
    And "API" is at 140, 240

  Scenario: Undo a grouping
    When I group "Orders, Paid?"
    And I undo
    Then "Orders" is not in a group
    And "Paid?" is not in a group

  Rule: A group has at least two shapes, and all of them exist

    Scenario: A group of one
      When I try to group "Orders"
      Then the edit is refused because 'a group needs at least two shapes'
      And "Orders" is not in a group

    Scenario: A shape that is not there
      When I try to group "Orders, Ghost"
      Then the edit is refused because 'there is no shape called "Ghost"'
      And "Orders" is not in a group
