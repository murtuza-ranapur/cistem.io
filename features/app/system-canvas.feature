Feature: A system diagram drawn on the canvas screen
  A system diagram is drawn by the same screen as every other canvas. What a system does is kept:
  components are moved, connected, renamed and selected with a box as before; and what any canvas
  has comes with it: a frame or text beside the system, the same mouse and finger rules.

  Background:
    Given I am in the app
    When I open this system file:
      """
      { "version": 4, "kind": "system", "meta": { "title": "Shop" },
        "model": { "nodes": [ { "id": "n1", "kind": "entry", "name": "Clients", "rps": 1200 },
                              { "id": "n2", "kind": "service", "name": "api", "container": "c1" },
                              { "id": "n3", "kind": "db", "name": "orders", "container": "c1" } ],
                   "edges": [ { "id": "e1", "from": "n1", "to": "n2", "calls": 1 } ],
                   "containers": [ { "id": "c1", "kind": "cloud", "name": "AWS", "parent": null } ], "links": [] },
        "layout": { "positions": { "n1": { "x": 80, "y": 120 }, "n2": { "x": 360, "y": 120 }, "n3": { "x": 640, "y": 120 } }, "frames": {} } }
      """

  Rule: A system is still drawn and edited as a system

    Scenario: It is drawn on the canvas screen
      Then the system is drawn on the canvas screen

    Scenario: Drag from a component's dot to another component to connect them
      When I drag from the right dot of "api" to "orders"
      Then the saved system has the connections "Clients > api x1, api > orders x1"

    Scenario: One component calls another along one connection, not two
      When I drag from the right dot of "Clients" to "api"
      Then the saved system has the connections "Clients > api x1"

    Scenario: Moving a component is one undo step
      Given I drag the component "Clients" by 0, 200
      When I undo
      Then the saved system has "Clients" at 80, 120

    Scenario: Double-click a component to rename it
      When I double-click the component "api" and type "checkout"
      Then the saved system has the components "entry Clients, service checkout, db orders"

  Rule: A frame or text can sit on a system, and stays when the system changes

    Scenario: A frame is added, saved as a shape, and has the shape's panel
      When I add a frame from the palette
      Then the saved canvas has 1 "frame"
      And the panel shows the shape's label field

    Scenario: The frame stays when a component is moved
      Given I add a frame from the palette
      When I drag the component "Clients" by 0, 200
      Then the saved canvas has 1 "frame"
      And the saved system has "Clients" at 80, 320

    Scenario: A frame is drawn behind the system
      Given I add a frame from the palette
      Then the frame is drawn before the system

    Scenario: A card is drawn by the screen, between the system's lines and its labels
      Then the cards are drawn after the system's lines and before its labels

    Scenario: The selected card is drawn over the others
      When I click the component "Clients"
      Then the card of "Clients" is the last one drawn

    Scenario: A connection is drawn by the screen, in one smooth sweep under the cards
      Then the connection runs in one smooth sweep
      And the connection is drawn under the cards

    Scenario: A connection can be set to run in elbows, and back
      When I click the connection
      And I set the connection's route to "Elbow"
      Then the connection runs in level and upright runs
      And the saved connection has the route "elbow"
      When I set the connection's route to "Smooth"
      Then the connection runs in one smooth sweep
      And the saved connection has no route of its own

    Scenario: A box drawn across the system takes its components and the frame beside them
      Given I add a frame from the palette
      When I draw a box across the whole system with Shift held
      And I press Delete
      Then the saved system has the components ""
      And the saved canvas has 0 "frame"
