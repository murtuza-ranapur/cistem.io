Feature: A sequence on a phone
  A finger works a sequence as it works any canvas: a tap selects, and a drag from a lifeline
  draws a message.

  Background:
    Given I am on a phone
    And I am in the app
    And I open this sequence file:
      """
      { "version": 4, "kind": "sequence", "meta": { "title": "Orders" }, "layout": {},
        "model": { "participants": [ { "id": "web", "name": "web" }, { "id": "api", "name": "api" }, { "id": "db", "name": "db" } ],
                   "rows": [ { "t": "msg", "id": "r1", "from": "web", "to": "api", "label": "POST /orders", "style": "sync" },
                             { "t": "msg", "id": "r2", "from": "api", "to": "db", "label": "insert", "style": "sync" },
                             { "t": "msg", "id": "r3", "from": "api", "to": "web", "label": "201", "style": "reply" } ] } }
      """


  Scenario: Tap a message to select it
    When I tap the message "insert"
    Then the message "insert" is selected

  Scenario: Drag a finger from one lifeline to another to add a message
    When I drag my finger from the lifeline of "web" to the lifeline of "db" below the last message
    Then the saved sequence's messages are "POST /orders, insert, 201, (web > db)"
