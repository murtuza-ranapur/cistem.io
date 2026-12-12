Feature: A floating layout on a phone
  On a narrow screen nothing takes a strip off the canvas: the title, the undo pill, the bottom bar,
  the verdict and the fit button all float over it. The bottom bar is never empty: beside the +
  that opens everything, it keeps the few things each kind of diagram adds most.

  Rule: The bar keeps four things to hand, on every kind of diagram

    Scenario Outline: A new <kind> diagram
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I tap the title and choose "New diagram", then "<kind>"
      Then the bar offers 4 things to add

      Examples:
        | kind     |
        | System   |
        | Sequence |
        | Class    |

    Scenario: A system diagram keeps the pieces most systems are made of
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I tap the title and choose "New diagram", then "System"
      Then the bar offers "Microservice, Postgres, Kafka topic, Redis"

    Scenario: What you add most takes the last place
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      Then the bar offers "Line, Text, Sticky, Rectangle"
      When I tap "Add" on the bar
      And I pick "diamond" from the sheet
      And I tap empty canvas
      Then the bar offers "Line, Text, Sticky, Diamond"

  Rule: Fitting the diagram keeps it clear of what floats

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: The fit button takes the place of the zoom buttons
      Then there are no zoom buttons
      When I drag my finger from empty canvas by 150, 260
      And I tap the fit button
      Then every shape is clear of what floats over the canvas

  Rule: A verdict floats just above the bar

    Scenario: A sequence diagram's verdict
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I tap the title and choose "New diagram", then "Sequence"
      Then the bar reads "Sequence"
      And the verdict floats just above the bar
