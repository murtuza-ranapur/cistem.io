Feature: Copying shapes
  A copy is a piece of a canvas: the shapes chosen, whole, with what is inside a chosen container and
  the lines between them. Pasting it puts copies on a canvas, each with an id of its own. It is the
  same on every kind of canvas; a kind only says what it takes and where a copy goes in its order.

  Background:
    Given an empty canvas
    And the kinds of shape "rectangle" and "diamond"
    And the kind of shape "frame", which can contain other shapes
    And the kind of line "arrow"
    And the kind of line "call", which is a connection
    And a "frame" called "Zone" at 0, 0
    And a "rectangle" called "Orders" at 20, 40 inside "Zone"
    And a "rectangle" called "Ship" at 220, 40 inside "Zone"
    And a "diamond" called "Paid?" at 600, 40
    And I join "Orders" to "Ship" with an "arrow" called "flow"
    And I join "Ship" to "Paid?" with a "call" called "check"

  Rule: What is copied

    Scenario: A container is copied with what is inside it, and the lines between them
      When I copy "Zone"
      Then what is copied is "Zone, Orders, Ship, flow"

    Scenario: A line between two copied shapes comes along, chosen or not
      When I copy "Orders, Ship"
      Then what is copied is "Orders, Ship, flow"

    Scenario: A line to a shape that is not copied comes only when it is chosen
      When I copy "Ship"
      Then what is copied is "Ship"
      When I copy "Ship, check"
      Then what is copied is "Ship, check"

  Rule: A copy is new, and points at the other copies

    Scenario: Each copy has an id of its own and is placed away from the original
      When I copy "Zone"
      And I paste it 0, 300 away
      Then there are 10 shapes on the canvas
      And the copy of "Orders" is at 20, 340
      And "Orders" is at 20, 40

    Scenario: A copy is inside the copy of what the original was inside
      When I copy "Zone"
      And I paste it 0, 300 away
      Then the copy of "Orders" is inside the copy of "Zone"

    Scenario: A copied line joins the copies
      When I copy "Zone"
      And I paste it 0, 300 away
      Then the copy of "flow" runs from the copy of "Orders" to the copy of "Ship"

    Scenario: A copy of a shape in a container that was not copied stays in that container
      When I copy "Orders"
      And I paste it 0, 300 away
      Then the copy of "Orders" is inside "Zone"

    Scenario: A whole group is copied as a group of its own
      Given I group "Orders, Ship"
      When I copy "Orders, Ship"
      And I paste it 0, 300 away
      Then the copy of "Orders" and the copy of "Ship" are in the same group
      And that group is not the group of "Orders"

    Scenario: One shape copied out of a group is in no group
      Given I group "Orders, Ship"
      When I copy "Orders"
      And I paste it 0, 300 away
      Then the copy of "Orders" is in no group

  Rule: A line whose other end was not copied

    Scenario: It stays attached to the shape that is still here
      When I copy "Ship, check"
      And I paste it 0, 300 away
      Then the copy of "check" runs from the copy of "Ship" to "Paid?"

    Scenario: A plain line keeps a loose end where the shape was, when that shape is not here
      Given I copy "Orders, flow"
      And I delete "Ship"
      When I paste it 0, 300 away
      Then the copy of "flow" starts at the copy of "Orders" and its end is loose

    Scenario: A connection cannot have a loose end: it is left out
      Given I copy "Ship, check"
      And I delete "Paid?"
      When I paste it 0, 300 away
      Then there is no copy of "check"
      And 1 of what was copied was left out

  Rule: A canvas takes what its kind takes

    Scenario: A shape of a kind this canvas does not have is left out
      Given I copy "Orders, Paid?"
      And this canvas does not take the kind "diamond"
      When I paste it 0, 300 away
      Then there is no copy of "Paid?"
      And 1 of what was copied was left out

  Rule: Where the list of shapes is an order, a copy goes where it is put in it

    Scenario: After a shape
      When I copy "Paid?"
      And I paste it after "Orders" in the order
      Then the shapes are in the order "Zone, Orders, copy of Paid?, Ship, Paid?, flow, check"

    Scenario: Just before a shape
      When I copy "Paid?"
      And I paste it before "Ship" in the order
      Then the shapes are in the order "Zone, Orders, copy of Paid?, Ship, Paid?, flow, check"

    Scenario: After a container means after everything inside it
      When I copy "Paid?"
      And I paste it after "Zone" in the order
      Then the shapes are in the order "Zone, Orders, Ship, copy of Paid?, Paid?, flow, check"
