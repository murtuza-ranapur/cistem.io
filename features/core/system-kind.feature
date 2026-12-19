Feature: A system canvas
  The system kind of canvas, built on the same shapes, lines and editor as free-form. What it adds
  is what a component can take under load, and the sums: how much traffic reaches each component,
  where it saturates, how long a request takes. Those are worked out from the canvas each time and
  never saved in it.

  Rule: It takes components, environments and two kinds of line; its screen offers those, the kind's palette the plain shapes

    Scenario: Its palette
      Then the palette of the "system" kind offers "Shapes: frame, text, arrow"

    Scenario: What its screen offers is still part of it
      Then the "system" kind takes "entry, service, db, queue, environment, call, link"

    Scenario: A component gets its load fields from the kind, with the usual defaults
      Given a system canvas
      And a "db" called "Orders DB" at 0, 0
      Then the "maxQps" of "Orders DB" is 5000
      And the "replicas" of "Orders DB" is 1

    Scenario: A plain shape that is not listed is refused
      Given a system canvas
      When I try to add a "diamond" called "Paid?" at 0, 0
      Then the edit is refused because "\"diamond\" is not a kind of shape"

  Rule: Load is worked out from the canvas

    Background:
      Given a system canvas
      And an "entry" called "Clients" at 0, 0
      And a "service" called "API" at 200, 0
      And a "db" called "Orders DB" at 400, 0
      And there is a "call" called "requests" from "Clients" to "API"
      And there is a "call" called "queries" from "API" to "Orders DB"

    Scenario: Traffic follows the calls
      When I set the "rps" of "Clients" to 1200
      Then the load on "API" is 1200
      And "API" can take 2400
      And "API" is "ok"
      And the load on "Orders DB" is 1200

    Scenario: More than a component can take
      When I set the "rps" of "Clients" to 3000
      Then "API" is "crit"
      And the worst component is "API"

    Scenario: More instances, more capacity
      Given I set the "rps" of "Clients" to 3000
      When I set the "instances" of "API" to 6
      Then "API" can take 4800
      And "API" is "ok"

    Scenario: A call made twice for every request doubles what arrives
      Given I set the "rps" of "Clients" to 1200
      When I set the "calls" of "queries" to 2
      Then the load on "Orders DB" is 2400
      And the call "queries" carries 2400

    Scenario: Undo takes the load back with it
      Given I set the "rps" of "Clients" to 1200
      And I set the "rps" of "Clients" to 3000
      When I undo
      Then the load on "API" is 1200

    Scenario: A note takes no part
      When I add a "sticky" called "Remember" at 0, 200
      Then "Remember" carries no load

    Scenario: Nothing worked out is saved
      Given I set the "rps" of "Clients" to 1200
      When I save the canvas
      Then the file says nothing of "load, cap, util, status"

  Rule: A call that crosses between environments takes longer

    Scenario: The link between two environments says how long
      Given a system canvas
      And an "environment" called "AWS" at 0, 0, 400 wide and 300 high
      And an "environment" called "Office" at 600, 0, 400 wide and 300 high
      And a "service" called "API" at 40, 60 inside "AWS"
      And a "db" called "Ledger" at 640, 60 inside "Office"
      And there is a "call" called "queries" from "API" to "Ledger"
      And there is a "link" called "vpn" from "AWS" to "Office"
      When I set the "latencyMs" of "vpn" to 40
      Then the call "queries" takes 40 more to cross

    Scenario: Inside one environment it costs nothing
      Given a system canvas
      And an "environment" called "AWS" at 0, 0, 400 wide and 300 high
      And a "service" called "API" at 40, 60 inside "AWS"
      And a "db" called "Ledger" at 200, 60 inside "AWS"
      And there is a "call" called "queries" from "API" to "Ledger"
      Then the call "queries" takes 0 more to cross

  Rule: Another shape takes part by an adapter alone

    Scenario: A plain cylinder made a store on a system canvas
      Given a system canvas where a "cylinder" is a store that takes 1000 queries a second
      And an "entry" called "Clients" at 0, 0
      And a "cylinder" called "Archive" at 200, 0
      And there is a "call" called "reads" from "Clients" to "Archive"
      When I set the "rps" of "Clients" to 800
      Then the load on "Archive" is 800
      And "Archive" can take 1000
      And "Archive" is "warn"

  Rule: A system diagram of today gives the same answers as a canvas

    Scenario Outline: <diagram>
      Given the system diagram "<diagram>" as a canvas
      Then the canvas breaks no rule
      And it works out the same load as the diagram does today
      And made a diagram again it is the same diagram

      Examples:
        | diagram                |
        | the checkout example   |
        | parity.json            |
        | parity-loop.json       |
        | parity-partitions.json |
        | parity-async.json      |
        | parity-unreached.json  |
        | parity-types.json      |

    Scenario: Text where a number belongs is worked out as before, and reported
      Given the system diagram "parity-absurd.json" as a canvas
      Then it works out the same load as the diagram does today
      And made a diagram again it is the same diagram
      And the canvas reports "\"rps\" of \"n47\" must be a number"
