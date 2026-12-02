Feature: Shapes inside other shapes
  Some kinds of shape can contain others: an environment holds services, a frame holds a few boxes.
  A shape remembers which shape it is inside; the container keeps no list. Every location is
  measured from the canvas, so moving a container moves what is inside it.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"
    And the kind of shape "environment", which can contain other shapes

  Scenario: Put a shape inside a container
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40
    When I put "API" inside "AWS"
    Then "API" is inside "AWS"

  Scenario: Going inside a container does not move the shape
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40
    When I put "API" inside "AWS"
    Then "API" is at 40, 40

  Scenario: Add a shape straight into a container
    Given an "environment" called "AWS" at 0, 0
    When I add a "rectangle" called "API" at 40, 40 inside "AWS"
    Then "API" is inside "AWS"

  Scenario: Take a shape out of its container
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    When I take "API" out of its container
    Then "API" is not inside anything
    And "API" is at 40, 40

  Scenario: Moving a container moves what is inside it
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    And a "rectangle" called "Outside" at 600, 40
    When I move "AWS" by 100, 20
    Then "AWS" is at 100, 20
    And "API" is at 140, 60
    And "Outside" is at 600, 40

  Scenario: Moving a shape inside a container moves only that shape
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    And a "rectangle" called "Worker" at 200, 40 inside "AWS"
    When I move "API" by 10, 10
    Then "API" is at 50, 50
    And "Worker" is at 200, 40
    And "AWS" is at 0, 0

  Scenario: Containers nest to any depth
    Given an "environment" called "AWS" at 0, 0
    And an "environment" called "VPC" at 20, 20 inside "AWS"
    And an "environment" called "Subnet" at 40, 40 inside "VPC"
    And a "rectangle" called "API" at 60, 60 inside "Subnet"
    When I move "AWS" by 100, 0
    Then "VPC" is at 120, 20
    And "Subnet" is at 140, 40
    And "API" is at 160, 60

  Scenario: Resizing a container from its left edge leaves what is inside it where it is
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    When I resize "AWS" to 300 by 200, starting at -100, 0
    Then "AWS" is at -100, 0
    And "API" is at 40, 40

  Scenario: Undoing a container's move puts everything back
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    When I move "AWS" by 100, 20
    And I undo
    Then "AWS" is at 0, 0
    And "API" is at 40, 40

  Scenario: Deleting a container keeps what was inside it
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    When I delete "AWS"
    Then the canvas has 1 shape
    And "API" is not inside anything
    And "API" is at 40, 40

  Scenario: Deleting a container in the middle moves its contents up one level
    Given an "environment" called "AWS" at 0, 0
    And an "environment" called "VPC" at 20, 20 inside "AWS"
    And a "rectangle" called "API" at 60, 60 inside "VPC"
    When I delete "VPC"
    Then "API" is inside "AWS"

  Scenario: Deleting a container together with what is inside it
    Given an "environment" called "AWS" at 0, 0
    And an "environment" called "VPC" at 20, 20 inside "AWS"
    And a "rectangle" called "API" at 60, 60 inside "VPC"
    And a "rectangle" called "Outside" at 600, 40
    When I delete "AWS" and everything inside it
    Then the canvas has 1 shape
    And "Outside" is at 600, 40

  Scenario: Undo brings back a container and everything that was inside it
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    When I delete "AWS" and everything inside it
    And I undo
    Then the canvas has 2 shapes
    And "API" is inside "AWS"

  Scenario: Deleting a shape leaves its container alone
    Given an "environment" called "AWS" at 0, 0
    And a "rectangle" called "API" at 40, 40 inside "AWS"
    When I delete "API"
    Then the canvas has 1 shape
    And "AWS" is at 0, 0

  Rule: A shape can only be inside something that exists, can contain, and is not inside it

    Scenario: A kind of shape that cannot contain
      Given a "rectangle" called "Orders" at 0, 0
      And a "diamond" called "Paid?" at 40, 40
      When I try to put "Paid?" inside "Orders"
      Then the edit is refused because '"Orders" cannot contain other shapes'
      And "Paid?" is not inside anything

    Scenario: A container that is not there
      Given a "rectangle" called "API" at 40, 40
      When I try to put "API" inside "Ghost"
      Then the edit is refused because 'there is no shape called "Ghost" to put "API" inside'

    Scenario: Adding a shape into a container that is not there
      When I try to add a "rectangle" called "API" at 40, 40 inside "Ghost"
      Then the edit is refused because 'there is no shape called "Ghost" to put "API" inside'
      And the canvas has 0 shapes

    Scenario: A container inside itself
      Given an "environment" called "AWS" at 0, 0
      When I try to put "AWS" inside "AWS"
      Then the edit is refused because '"AWS" cannot be inside itself'

    Scenario: Two containers inside each other
      Given an "environment" called "AWS" at 0, 0
      And an "environment" called "VPC" at 20, 20 inside "AWS"
      When I try to put "AWS" inside "VPC"
      Then the edit is refused because '"AWS" cannot be inside "VPC", which is inside it'
      And "AWS" is not inside anything

    Scenario: A loop three levels deep
      Given an "environment" called "AWS" at 0, 0
      And an "environment" called "VPC" at 20, 20 inside "AWS"
      And an "environment" called "Subnet" at 40, 40 inside "VPC"
      When I try to put "AWS" inside "Subnet"
      Then the edit is refused because '"AWS" cannot be inside "Subnet", which is inside it'
