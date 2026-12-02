Feature: References between diagrams
  A shape can stand for a shape somewhere else: a participant in a sequence diagram that IS the
  payments-api component of the system diagram. It then shows that shape's label, logo and
  properties, and stays in step when they change. It is still drawn as its own kind.

  The target can disappear: deleted, or in a diagram that was not shared along with this one.
  So a reference keeps a copy of what it last saw, and shows that with the link marked missing.

  Background:
    Given the plain shapes
    And the kind of shape "Service" with these properties:
      | name      | type   | default |
      | instances | number | 2       |
    And the kind of shape "Service", which can have a logo and starts with "service.svg"
    And the kind of shape "participant", which can have a logo and starts with "person.svg"
    And a saved diagram "System" with a "Service" called "payments-api"
    And on "System", the "instances" of "payments-api" is set to 4
    And on "System", "payments-api" has the logo "pay.svg"
    And I am drawing a diagram called "Checkout"
    And a "participant" called "Pay" at 0, 0

  Rule: A shape that stands for another shows that shape's label, logo and properties

    Scenario: Point a participant at a component in another diagram
      When I point "Pay" at "payments-api" on "System"
      Then "Pay" shows the label "payments-api"
      And "Pay" shows the logo "pay.svg"
      And "Pay" shows "instances" as 4
      And the link from "Pay" is intact

    Scenario: It is still drawn as its own kind, where it was
      When I point "Pay" at "payments-api" on "System"
      Then "Pay" is still a "participant"
      And "Pay" is at 0, 0

    Scenario: It follows the target when the target changes
      Given I point "Pay" at "payments-api" on "System"
      When on "System", "payments-api" is relabelled "payments-service"
      Then "Pay" shows the label "payments-service"

    Scenario: A property the target has not set shows the target kind's default
      Given a saved diagram "System" with a "Service" called "ledger"
      When I point "Pay" at "ledger" on "System"
      Then "Pay" shows "instances" as 2
      And "Pay" shows the logo "service.svg"

    Scenario: A reference within one diagram
      Given a "Service" called "orders-api" at 300, 0
      When I point "Pay" at "orders-api"
      And I label "orders-api" "orders-service"
      Then "Pay" shows the label "orders-service"

    Scenario: Before deleting a shape, you can ask what points at it
      Given a "participant" called "Pay again" at 300, 0
      And I point "Pay" at "payments-api" on "System"
      And I point "Pay again" at "payments-api" on "System"
      When I save my diagram
      Then "payments-api" on "System" is pointed at from "Pay on Checkout, Pay again on Checkout"

    Scenario: Undo a reference
      When I point "Pay" at "payments-api" on "System"
      And I undo
      Then "Pay" stands for nothing
      And "Pay" shows the label "Pay"

  Rule: What it shows is the target's, so it is changed on the target

    Background:
      Given I point "Pay" at "payments-api" on "System"

    Scenario: Its label
      When I try to label "Pay" "Payments"
      Then the edit is refused because '"Pay" stands for "payments-api", so its label is changed there'

    Scenario: Its properties
      When I try to set the "instances" of "Pay" to 9
      Then the edit is refused because '"Pay" stands for "payments-api", so its properties are changed there'

    Scenario: Its logo
      When I try to give "Pay" the logo "other.svg"
      Then the edit is refused because '"Pay" stands for "payments-api", so its logo is changed there'

    Scenario: Its place and size are its own
      When I move "Pay" by 50, 0
      And I resize "Pay" to 200 by 300
      Then "Pay" is at 50, 0
      And on "System", "payments-api" is still labelled "payments-api"

  Rule: When the target cannot be found, the shape shows what it last saw

    Scenario: The target is deleted
      Given I point "Pay" at "payments-api" on "System"
      When on "System", "payments-api" is deleted
      Then the link from "Pay" is missing
      And "Pay" shows the label "payments-api"
      And "Pay" shows the logo "pay.svg"
      And "Pay" shows "instances" as 4

    Scenario: The diagram is sent to someone who does not have the other one
      Given I point "Pay" at "payments-api" on "System"
      When I send my diagram to someone who does not have "System"
      Then the link from "Pay" is missing
      And "Pay" shows the label "payments-api"

    Scenario: What it last saw is brought up to date whenever the diagram is opened
      Given I point "Pay" at "payments-api" on "System"
      And on "System", "payments-api" is relabelled "payments-service"
      And I close my diagram and open it again
      When on "System", "payments-api" is deleted
      Then the link from "Pay" is missing
      And "Pay" shows the label "payments-service"

    Scenario: If it was not opened in between, it shows what it saw when it was pointed
      Given I point "Pay" at "payments-api" on "System"
      And on "System", "payments-api" is relabelled "payments-service"
      When on "System", "payments-api" is deleted
      Then "Pay" shows the label "payments-api"

    Scenario: Bringing it up to date is not something to undo
      Given I point "Pay" at "payments-api" on "System"
      And on "System", "payments-api" is relabelled "payments-service"
      And I close my diagram and open it again
      When I undo
      Then "Pay" shows the label "payments-service"

    Scenario: If the target comes back, the link is intact again
      Given I point "Pay" at "payments-api" on "System"
      And on "System", "payments-api" is deleted
      When a saved diagram "System" with a "Service" called "payments-api"
      Then the link from "Pay" is intact

  Rule: A referencing shape can be made to stand on its own, keeping what it last saw

    Scenario: It keeps the label and logo
      Given I point "Pay" at "payments-api" on "System"
      When I make "Pay" stand on its own
      Then "Pay" stands for nothing
      And "Pay" shows the label "payments-api"
      And "Pay" shows the logo "pay.svg"

    Scenario: Then it can be changed like any other shape
      Given I point "Pay" at "payments-api" on "System"
      And I make "Pay" stand on its own
      When I label "Pay" "Payments"
      Then "Pay" shows the label "Payments"
      And on "System", "payments-api" is still labelled "payments-api"

    Scenario: A shape of the same kind as its target keeps the properties too
      Given a "Service" called "Pay copy" at 300, 0
      And I point "Pay copy" at "payments-api" on "System"
      When I make "Pay copy" stand on its own
      Then the "instances" of "Pay copy" is 4

    Scenario: A shape of another kind does not take properties that would not fit it
      Given I point "Pay" at "payments-api" on "System"
      When I make "Pay" stand on its own
      Then the "instances" of "Pay" is not set

    Scenario: This works when the target is gone, which is how a missing link is cleared
      Given I point "Pay" at "payments-api" on "System"
      And on "System", "payments-api" is deleted
      When I make "Pay" stand on its own
      Then "Pay" stands for nothing
      And "Pay" shows the label "payments-api"

    Scenario: A shape that stands for nothing has nothing to undo
      When I try to make "Pay" stand on its own
      Then the edit is refused because '"Pay" does not stand for another shape'

  Rule: A reference points at an original that exists, never at itself or at another reference

    Scenario: A shape that is not there
      When I try to point "Pay" at "ghost" on "System"
      Then the edit is refused because 'there is no shape called "ghost" to point at'
      And "Pay" stands for nothing

    Scenario: Itself
      When I try to point "Pay" at "Pay"
      Then the edit is refused because '"Pay" cannot point at itself'

    Scenario: Another reference
      Given a "participant" called "Second" at 300, 0
      And I point "Pay" at "payments-api" on "System"
      When I try to point "Second" at "Pay"
      Then the edit is refused because '"Second" must point at an original, and "Pay" is itself a reference'

    Scenario: So two shapes can never point at each other
      Given a "participant" called "Second" at 300, 0
      And I point "Pay" at "Second"
      # "Pay" already points at "Second"; if "Second" pointed anywhere, "Pay" would be pointing at a reference
      When I try to point "Second" at "Pay"
      Then the edit is refused because '"Pay" must point at an original, and "Second" is itself a reference'
      And "Second" stands for nothing

  Rule: A logo belongs to kinds of shape that allow one

    Scenario: A kind's own logo, until the shape is given one
      Given a "Service" called "orders-api" at 300, 0
      Then "orders-api" shows the logo "service.svg"
      When I give "orders-api" the logo "orders.svg"
      Then "orders-api" shows the logo "orders.svg"

    Scenario: Taking a shape's logo off brings back its kind's
      Given a "Service" called "orders-api" at 300, 0
      And I give "orders-api" the logo "orders.svg"
      When I take the logo off "orders-api"
      Then "orders-api" shows the logo "service.svg"

    Scenario: A plain shape cannot have a logo
      Given a "rectangle" called "Box" at 300, 0
      When I try to give "Box" the logo "aws.svg"
      Then the edit is refused because 'a rectangle cannot have a logo'
      And "Box" shows no logo
