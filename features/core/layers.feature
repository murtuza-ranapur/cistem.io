Feature: Layers
  There are no layers as such. The canvas keeps its shapes in a list, and draws them in that
  order: the last one is on top. Bringing a shape forward or sending it back moves it in the list.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"
    And the kind of shape "environment", which can contain other shapes
    And a "rectangle" called "A" at 0, 0
    And a "rectangle" called "B" at 10, 10
    And a "rectangle" called "C" at 20, 20

  Scenario: Bring to the front
    When I bring "A" to the front
    Then the shapes from back to front are "B, C, A"

  Scenario: Send to the back
    When I send "C" to the back
    Then the shapes from back to front are "C, A, B"

  Scenario: Bring forward one step
    When I bring "A" forward
    Then the shapes from back to front are "B, A, C"

  Scenario: Send backward one step
    When I send "C" backward
    Then the shapes from back to front are "A, C, B"

  Scenario: Reordering does not move anything
    When I bring "A" to the front
    Then "A" is at 0, 0

  Scenario: Undo a reorder
    When I bring "A" to the front
    And I undo
    Then the shapes from back to front are "A, B, C"

  Scenario: A shape already at the front stays there, and it is not a step to undo
    When I bring "C" to the front
    And I bring "C" forward
    Then the shapes from back to front are "A, B, C"
    When I undo
    Then the shapes from back to front are "A, B"

  Scenario: A shape already at the back stays there
    When I send "A" to the back
    And I send "A" backward
    Then the shapes from back to front are "A, B, C"

  Rule: A container brings what is inside it, and nothing goes behind its own container

    Background:
      Given an "environment" called "AWS" at 100, 100
      And a "rectangle" called "API" at 120, 120 inside "AWS"
      And a "rectangle" called "Worker" at 140, 140 inside "AWS"

    Scenario: Sending a container to the back takes its contents with it
      When I send "AWS" to the back
      Then the shapes from back to front are "AWS, API, Worker, A, B, C"

    Scenario: Bringing a container to the front takes its contents with it
      When I send "AWS" to the back
      And I bring "AWS" to the front
      Then the shapes from back to front are "A, B, C, AWS, API, Worker"

    Scenario: A shape sent to the back stops just above its container
      When I send "Worker" to the back
      Then the shapes from back to front are "A, B, C, AWS, Worker, API"

    Scenario: A shape sent backward cannot pass its container
      When I send "API" backward
      Then the shapes from back to front are "A, B, C, AWS, API, Worker"

    Scenario: A container steps past one shape at a time, as one block
      When I send "AWS" backward
      Then the shapes from back to front are "A, B, AWS, API, Worker, C"

    Scenario: A shape put inside a container that is in front of it comes forward
      When I put "A" inside "AWS"
      Then the shapes from back to front are "B, C, AWS, API, Worker, A"

    Scenario: A shape already in front of its new container stays where it is
      Given a "rectangle" called "D" at 30, 30
      When I put "D" inside "AWS"
      Then the shapes from back to front are "A, B, C, AWS, API, Worker, D"

  Rule: Where the list is an order that means something, a shape is put before or after another

    Background:
      Given an "environment" called "AWS" at 100, 100
      And a "rectangle" called "API" at 120, 120 inside "AWS"
      And a "rectangle" called "Worker" at 140, 140 inside "AWS"

    Scenario: Before a shape
      When I put "C" before "A" in the order
      Then the shapes from back to front are "C, A, B, AWS, API, Worker"

    Scenario: After a shape and everything inside it
      When I put "A" after "AWS" in the order
      Then the shapes from back to front are "B, C, AWS, API, Worker, A"

    Scenario: What is inside a shape goes with it
      When I put "AWS" before "B" in the order
      Then the shapes from back to front are "A, AWS, API, Worker, B, C"

    Scenario: A shape cannot go before what is inside it
      When I put "AWS" before "Worker" in the order
      Then the edit is refused because '"Worker" is inside "AWS"'

    Scenario: A shape cannot go behind the shape it is inside
      When I put "API" before "A" in the order
      Then the edit is refused because '"API" must be drawn in front of "AWS", which it is inside'

    Scenario: A shape that is already there is left alone, and it is not a step to undo
      When I put "B" before "C" in the order
      And I undo
      Then the shapes from back to front are "A, B, C, AWS, API"
