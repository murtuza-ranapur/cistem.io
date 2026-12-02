Feature: Placing shapes on a canvas
  A canvas holds shapes. Each shape is of a known kind, sits at a place the user chose
  and has a size the user chose. Every change is an edit; an edit that makes no sense is refused
  and leaves the canvas exactly as it was.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"

  Scenario: Add a shape
    When I add a "rectangle" called "Orders" at 100, 50
    Then the canvas has 1 shape
    And "Orders" is a "rectangle"
    And "Orders" is at 100, 50

  Scenario: A new shape has a default size
    When I add a "rectangle" called "Orders" at 0, 0
    Then "Orders" is 120 wide and 60 high

  Scenario: The canvas has no edge
    When I add a "rectangle" called "Far away" at -4000, -250
    Then "Far away" is at -4000, -250

  Scenario: Move a shape
    Given a "rectangle" called "Orders" at 100, 50
    When I move "Orders" by 20, -10
    Then "Orders" is at 120, 40

  Scenario: Moving a shape leaves the others where they were
    Given a "rectangle" called "Orders" at 100, 50
    And a "diamond" called "Paid?" at 300, 50
    When I move "Orders" by 20, 20
    Then "Paid?" is at 300, 50

  Scenario: Resize a shape
    Given a "rectangle" called "Orders" at 100, 50
    When I resize "Orders" to 200 by 80
    Then "Orders" is 200 wide and 80 high
    And "Orders" is at 100, 50

  Scenario: Resize from the left edge: the right edge stays where it was
    Given a "rectangle" called "Orders" at 100, 50
    When I resize "Orders" to 200 by 60, starting at 20, 50
    Then "Orders" is at 20, 50
    And "Orders" is 200 wide and 60 high

  Scenario: Delete a shape
    Given a "rectangle" called "Orders" at 100, 50
    And a "diamond" called "Paid?" at 300, 50
    When I delete "Orders"
    Then the canvas has 1 shape
    And there is no shape called "Orders"

  Scenario: Shapes are kept in the order they were added
    Given a "rectangle" called "Orders" at 0, 0
    And a "diamond" called "Paid?" at 0, 0
    Then the shapes from back to front are "Orders, Paid?"

  Rule: An edit that makes no sense is refused and changes nothing

    Scenario: A kind of shape that does not exist
      When I try to add a "hexagon" called "Mystery" at 0, 0
      Then the edit is refused because '"hexagon" is not a kind of shape'
      And the canvas has 0 shapes

    Scenario: Two shapes with the same id
      Given a "rectangle" called "Orders" at 100, 50
      When I try to add a "diamond" called "Orders" at 300, 50
      Then the edit is refused because 'there is already a shape called "Orders"'
      And the canvas has 1 shape
      And "Orders" is a "rectangle"

    Scenario: Moving a shape that is not there
      When I try to move "Ghost" by 10, 10
      Then the edit is refused because 'there is no shape called "Ghost"'

    Scenario: A negative size
      Given a "rectangle" called "Orders" at 100, 50
      When I try to resize "Orders" to -10 by 80
      Then the edit is refused because '"Orders" cannot have a negative size'
      And "Orders" is 120 wide and 60 high

    Scenario: A command that does not exist
      Given a "rectangle" called "Orders" at 100, 50
      When I try the command "explode" on "Orders"
      Then the edit is refused because '"explode" is not a command'
