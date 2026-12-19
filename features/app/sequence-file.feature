Feature: A sequence is saved as a canvas
  A sequence diagram is a canvas of the sequence kind: its lifelines and steps are shapes, kept
  in order. The screen that draws it still thinks in lifelines and rows; what is saved, and what
  the server and Claude's tools read, is the canvas.

  Scenario: A sequence saved before it was a canvas still opens, and is saved as a canvas from then on
    Given I am in the app
    When I open this sequence file:
      """
      { "version": 4, "kind": "sequence", "meta": { "title": "Before" }, "layout": {},
        "model": { "participants": [ { "id": "web", "name": "web" }, { "id": "api", "name": "orders-api", "type": "service" } ],
                   "rows": [ { "t": "msg", "id": "r1", "from": "web", "to": "api", "label": "POST /orders", "style": "sync" },
                             { "t": "open", "id": "r2", "kind": "alt", "guard": "in stock" },
                             { "t": "msg", "id": "r3", "from": "api", "to": "web", "label": "201", "style": "reply" },
                             { "t": "else", "id": "r4", "guard": "sold out" },
                             { "t": "msg", "id": "r5", "from": "api", "to": "web", "label": "409", "style": "reply" },
                             { "t": "close", "id": "r6" } ] } }
      """
    Then I see the lifelines "web, orders-api"
    And I see the messages "POST /orders, 201, 409"
    And the saved sequence is a canvas of the "sequence" kind
    And the saved sequence reads:
      """
      participant web
      participant api "orders-api" service

      web -> api: POST /orders
      alt in stock
        api --> web: 201
      else sold out
        api --> web: 409
      end
      """

  Scenario: In the saved canvas, what is in a block has the block as its parent
    Given I am in the app
    When I open this sequence file:
      """
      { "version": 4, "kind": "sequence", "meta": { "title": "Loop" }, "layout": {},
        "model": { "participants": [ { "id": "a", "name": "a" }, { "id": "b", "name": "b" } ],
                   "rows": [ { "t": "open", "id": "r1", "kind": "loop", "guard": "each item" },
                             { "t": "msg", "id": "r2", "from": "a", "to": "b", "label": "send", "style": "async" },
                             { "t": "close", "id": "r3" } ] } }
      """
    Then in the saved canvas the message "send" is inside the block "each item"
