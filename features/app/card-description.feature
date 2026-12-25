Feature: A component's description is read on its card
  Every type of component has a description: a markdown property. It is written in the details panel, with
  the editor its type brings, and read on the card under the component's name: 4 lines when the card is
  closed, 12 when it is opened, and all of it in the panel.

  Background:
    Given I am in the app
    When I open this system file:
      """
      { "version": 4, "kind": "system", "meta": { "title": "Shop" },
        "model": { "nodes": [ { "id": "n1", "kind": "lb", "name": "edge", "description": "Spreads traffic over the API instances. Health checks every 5 seconds; a failing instance is taken out after three misses and put back after two passes in a row. TLS ends here. Sticky sessions are off. Idle connections are closed after a minute. Limits each client to a hundred requests a second. Logs every refused request. Runs in three zones. Owned by the platform team. Deploys go out one zone at a time, and a zone that fails its checks is rolled back before the next one starts. Certificates renew themselves a month before they run out. Access logs are kept for ninety days." },
                              { "id": "n2", "kind": "queue", "name": "payments.captured", "description": "One event per **captured** payment." },
                              { "id": "n3", "kind": "db", "name": "orders" } ],
                   "edges": [], "containers": [], "links": [] },
        "layout": { "positions": { "n1": { "x": 80, "y": 120 }, "n2": { "x": 400, "y": 120 }, "n3": { "x": 760, "y": 120 } }, "frames": {} } }
      """

  Rule: The card says the description under the name

    Scenario: A short description is said in full, with its markdown drawn
      Then the card of "payments.captured" says "One event per captured payment."
      And on the card of "payments.captured" the word "captured" is bold

    Scenario: A component without a description is as tall as it always was
      Then the card of "orders" says nothing under its name
      And the card of "orders" is 82 tall

    Scenario: A long description is cut to 4 lines, and says there is more
      Then the card of "edge" says 4 lines under its name
      And the last line on the card of "edge" ends with "…"

    Scenario: What follows the description sits under it, inside the card
      Then on every card the text, the chips and the bottom edge follow one another

    Scenario Outline: Whatever is written, each line ends inside the card
      Given I click the component "orders"
      When I type "<words>" as the description
      Then on every card the text, the chips and the bottom edge follow one another

      Examples:
        | words                                                                                         |
        | WWW MMM WWW MMM WWW MMM WWW MMM WWW MMM @@@ %%% WWW MMM WWW MMM                               |
        | HANDLES EVERY ORDER FOR THE UNITED KINGDOM AND QUEUES THE REST BEHIND A NIGHTLY BATCH        |
        | mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm |
        | 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789                  |
        | illicit little fjord; it'll fit, I think: (it will) [it did] ... illicit little fjord again   |

  Rule: A card with more to say can be opened

    Scenario: The arrow opens the card to 12 lines
      When I open the card of "edge"
      Then the card of "edge" says 12 lines under its name
      And on every card the text, the chips and the bottom edge follow one another

    Scenario: Closing it again says 4
      Given I open the card of "edge"
      When I open the card of "edge"
      Then the card of "edge" says 4 lines under its name

  Rule: It is written in the details panel, with the markdown editor

    Scenario: The panel offers the description with the markdown editor
      When I click the component "orders"
      Then the panel's "description" field is a markdown editor

    Scenario: What is typed there is said on the card and saved
      Given I click the component "orders"
      When I type "Every order, one row each." as the description
      Then the card of "orders" says "Every order, one row each."
      And the saved system has the description "Every order, one row each." on "orders"

    Scenario: Typing a description is one undo step
      Given I click the component "orders"
      And I type "Every order, one row each." as the description
      When I undo
      Then the card of "orders" says nothing under its name

    Scenario: The panel says how much of a long description the card shows
      When I click the component "edge"
      Then the panel says the card shows 12 of the description's lines when it is opened
