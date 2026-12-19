Feature: A system diagram is saved as a canvas
  What is stored for a system diagram is a canvas of the system kind: a component is a shape of
  its type, an environment a shape that holds them, a connection a line. The screen, the load
  model and the layout still think in components and connections; they read the canvas as that.

  Background:
    Given I am in the app
    When I open this system file:
      """
      { "version": 4, "kind": "system", "meta": { "title": "Before" },
        "model": { "nodes": [ { "id": "n1", "kind": "entry", "name": "Clients", "rps": 1200 },
                              { "id": "n2", "kind": "service", "name": "api", "instances": 3, "rpsPerInstance": 800, "latency": 20, "container": "c1" },
                              { "id": "n3", "kind": "db", "name": "orders", "maxQps": 5000, "replicas": 1, "readShare": 0.8, "latency": 8, "container": "c1" } ],
                   "edges": [ { "id": "e1", "from": "n1", "to": "n2", "calls": 1 }, { "id": "e2", "from": "n2", "to": "n3", "calls": 2, "label": "reads" } ],
                   "containers": [ { "id": "c1", "kind": "cloud", "name": "AWS", "parent": null } ], "links": [] },
        "layout": { "positions": { "n1": { "x": 40, "y": 120 }, "n2": { "x": 360, "y": 120 }, "n3": { "x": 680, "y": 120 } }, "frames": {} } }
      """

  Scenario: A diagram saved before it was a canvas still opens, and is saved as a canvas from then on
    Then I see the components "Clients, api, orders"
    And the saved system is a canvas of the "system" kind
    And in the saved canvas "api" is a "service" inside "AWS", at 360, 120
    And in the saved canvas the connection "reads" runs from "api" to "orders"

  Scenario: It still holds the same diagram
    Then the saved system has the components "entry Clients, service api, db orders"
    And the saved system has the connections "Clients > api x1, api > orders x2"
    And the saved system has "api" at 360, 120

  Scenario: A change is saved into the canvas, and undone out of it
    When I drag the component "api" by 80, 64
    Then the saved system has "api" at 440, 184
    When I undo
    Then the saved system has "api" at 360, 120

  Scenario: Nothing worked out is saved
    Then the saved canvas says nothing of "load, cap, util, status"
