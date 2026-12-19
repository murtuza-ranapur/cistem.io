Feature: A system diagram on a phone
  A finger works a system as it works any canvas: a tap selects a component, a drag on something
  selected moves it, and a drag on anything else moves the view.

  Background:
    Given I am on a phone
    And I am in the app
    And I open this system file:
      """
      { "version": 4, "kind": "system", "meta": { "title": "Shop" },
        "model": { "nodes": [ { "id": "n1", "kind": "entry", "name": "Clients", "rps": 1200 },
                              { "id": "n2", "kind": "service", "name": "api" },
                              { "id": "n3", "kind": "db", "name": "orders" } ],
                   "edges": [ { "id": "e1", "from": "n1", "to": "n2", "calls": 1 } ], "containers": [], "links": [] },
        "layout": { "positions": { "n1": { "x": 40, "y": 40 }, "n2": { "x": 40, "y": 200 }, "n3": { "x": 40, "y": 360 } }, "frames": {} } }
      """

  Scenario: Tap a component to select it
    When I tap the component "api"
    Then the component "api" is selected

  Scenario: A drag on a component that is selected moves it
    Given I tap the component "api"
    When I drag my finger from the component "api" by 60, 0
    Then the component "api" has moved

  Scenario: A drag on a component that is not selected moves the view, not it
    When I drag my finger from the component "api" by 60, 0
    Then the saved system has "api" at 40, 200
