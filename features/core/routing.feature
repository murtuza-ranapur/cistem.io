Feature: Finding a line's way
  A line can find its own route: level and upright runs from one end to the other, clear of the
  shapes in between, as short as it can be with as few turns as it can have.

  A route keeps 12 away from every shape. It leaves each end square to the side it is attached to.
  A turn counts the same as 24 of length, so a slightly longer line with fewer corners wins.

  Routes are written as the points they pass through. A new shape is 120 wide and 60 high.

  Background:
    Given an empty canvas
    And the plain shapes

  Rule: With nothing in the way, a line takes the simplest route

    Scenario: Side by side: straight across
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 300, 0
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route is "120,30 300,30"

    Scenario: Across and down: it turns halfway
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 300, 200
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route is "120,30 210,30 210,230 300,230"

    Scenario: From a side to a top: one corner
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 300, 200
      When a line finds its way from the right of "Orders" to the top of "Ledger"
      Then the route is "120,30 360,30 360,200"

    Scenario: Lines to a row of shapes share a trunk
      Given a "rectangle" called "Gateway" at 200, 0
      And a "rectangle" called "Users" at 0, 200
      And a "rectangle" called "Cart" at 400, 200
      When a line finds its way from the bottom of "Gateway" to the top of "Users"
      Then the route is "260,60 260,130 60,130 60,200"
      When a line finds its way from the bottom of "Gateway" to the top of "Cart"
      Then the route is "260,60 260,130 460,130 460,200"

  Rule: A line leaves and arrives square to the sides it is attached to

    Scenario: Attached to the far sides, it goes out and round
      Given a "rectangle" called "Orders" at 300, 0
      And a "rectangle" called "Ledger" at 0, 200
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route sets off to the right
      And the route arrives heading right
      And the route keeps 12 clear of "Orders"
      And the route keeps 12 clear of "Ledger"

  Rule: An end can ask for a longer straight run, so an arrowhead has room before the corner

    Scenario: Without it, the line turns 12 from the shape
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 300, 0
      When a line finds its way from the right of "Orders" to the bottom of "Ledger"
      Then the route arrives in a straight run of 12

    Scenario: With a lead of 24, it turns 24 from the shape
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 300, 0
      When a line finds its way from the right of "Orders" to the bottom of "Ledger", arriving straight for 24
      Then the route arrives in a straight run of 24

    Scenario: Shapes too close for both runs: they share the room
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 150, 0
      When a line finds its way from the right of "Orders" to the left of "Ledger", arriving straight for 24
      Then the route is "120,30 150,30"

  Rule: A line goes round what is in its way

    Scenario: Round a shape, by the shorter way
      Given a "rectangle" called "Orders" at 0, 100
      And a "rectangle" called "Cache" at 200, 40, 120 wide and 140 high
      And a "rectangle" called "Ledger" at 400, 100
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route passes below "Cache"
      And the route keeps 12 clear of "Cache"
      And the route has 4 turns

    Scenario: The shape moves, and the shorter way is now over the top
      Given a "rectangle" called "Orders" at 0, 100
      And a "rectangle" called "Cache" at 200, 80, 120 wide and 140 high
      And a "rectangle" called "Ledger" at 400, 100
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route passes above "Cache"

    Scenario: It never cuts through the shapes it is attached to
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 0, 200
      When a line finds its way from the top of "Orders" to the bottom of "Ledger"
      Then the route keeps 12 clear of "Orders"
      And the route keeps 12 clear of "Ledger"

    Scenario: Two shapes too close to pass between with room to spare
      Given a "rectangle" called "Orders" at 0, 0
      And a "rectangle" called "Ledger" at 136, 0
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route is "120,30 136,30"

    Scenario: Walled in: the line is drawn as if nothing were in the way
      Given a "rectangle" called "Orders" at 0, 100
      And a "rectangle" called "Ledger" at 400, 100
      And a "rectangle" called "North" at 350, 50, 220 wide and 20 high
      And a "rectangle" called "South" at 350, 190, 220 wide and 20 high
      And a "rectangle" called "West" at 350, 50, 20 wide and 160 high
      And a "rectangle" called "East" at 550, 50, 20 wide and 160 high
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the route is "120,130 400,130"

  Rule: A free end has no side, and sets off whichever way is best

    Scenario: From a point to a point
      Given a "rectangle" called "Cache" at 200, 40, 120 wide and 140 high
      When a line finds its way from 0, 100 to 500, 100
      Then the route is "0,100 0,28 500,28 500,100"

  Rule: Only the shapes near a line are looked at

    Scenario: A shape far away is not looked at
      Given a "rectangle" called "Orders" at 0, 100
      And a "rectangle" called "Cache" at 200, 40, 120 wide and 140 high
      And a "rectangle" called "Ledger" at 400, 100
      And a "rectangle" called "Faraway" at 2000, 2000
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the shapes looked at are "Orders, Cache, Ledger"

    Scenario: A shape in the way brings in what is beside it
      Going round the wall takes the line up to where Beside is, so Beside matters too.
      Given a "rectangle" called "Orders" at 0, 100
      And a "rectangle" called "Wall" at 200, -300, 120 wide and 700 high
      And a "rectangle" called "Beside" at 330, -290
      And a "rectangle" called "Ledger" at 500, 100
      And a "rectangle" called "Faraway" at 2000, 2000
      When a line finds its way from the right of "Orders" to the left of "Ledger"
      Then the shapes looked at are "Orders, Wall, Beside, Ledger"
      And the route keeps 12 clear of "Wall"
      And the route keeps 12 clear of "Beside"
