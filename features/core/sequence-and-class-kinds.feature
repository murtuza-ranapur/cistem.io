Feature: Sequence and class canvases
  The other two kinds of canvas, on the same shapes, lines and editor as free-form. What is checked
  here is that a diagram of today fits a canvas with nothing lost, and what each kind accepts.
  Drawing them from the canvas comes later.

  Rule: A sequence stores order, and a block holds its messages

    Background:
      Given this sequence as a canvas:
        """
        participant merchants, proxy
        participant ecom "ecom-transaction-payments" service
        participant items queue

        merchants -> proxy: POST /uploads
        alt merchant still on legacy
          proxy -> legacy: forward upload
          legacy --> proxy: 202 Accepted
        else
          proxy -> ecom: POST /payments/batch
          loop for each item
            ecom ->> items: publish item
            note over ecom, items: idempotent by itemId
          end
        end
        ecom --> merchants: done
        """

    Scenario: It breaks no rule and comes back the same sequence
      Then the canvas breaks no rule of its kind
      And made a diagram again it is the same sequence

    Scenario: The order of the sequence is the order of the canvas
      Then the steps in order are "POST /uploads, forward upload, 202 Accepted, POST /payments/batch, publish item, idempotent by itemId, done"

    Scenario: A message in a block has the block as its parent
      Then "forward upload" is inside the "alt" block "merchant still on legacy"
      And "POST /uploads" is inside no block

    Scenario: What follows an else is inside that branch, and the branch inside the block
      Then "POST /payments/batch" is inside a branch of the "alt" block "merchant still on legacy"

    Scenario: Blocks nest
      Then "publish item" is inside the "loop" block "for each item"
      And the "loop" block "for each item" is inside a branch of the "alt" block "merchant still on legacy"

    Scenario: A message joins two participants
      Then "POST /uploads" runs from "merchants" to "proxy"
      And the "kind" of the step "202 Accepted" is "reply"

    Scenario: A sticky note may sit anywhere on a sequence
      When I add a "sticky" called "Remember" at 500, 40
      Then the canvas breaks no rule of its kind
      And made a diagram again it is the same sequence

    Scenario: A plain shape that is not listed is refused
      When I try to add a "diamond" called "Paid?" at 0, 0
      Then the edit is refused because "\"diamond\" is not a kind of shape"

  Rule: A step goes where a row is, said as edits

    Background:
      Given this sequence as a canvas:
        """
        participant a, b

        a -> b: one
        alt first
          a -> b: two
        else
          a -> b: three
        end
        a -> b: four
        """

    Scenario: Before a step in a block, it is inside that block
      When I move the step "one" to before the step "two"
      Then the steps in order are "one, two, three, four"
      And "one" is inside the "alt" block "first"
      And the canvas breaks no rule of its kind

    Scenario: After an else, it is inside that branch
      When I move the step "four" to before the step "three"
      Then the steps in order are "one, two, four, three"
      And "four" is inside a branch of the "alt" block "first"

    Scenario: Before an else, it ends what came before the else
      When I move the step "one" to the end of the first part of the "alt" block "first"
      Then the steps in order are "two, one, three, four"
      And "one" is inside the "alt" block "first"

    Scenario: At the end of a block, it is the last step of its last branch
      When I move the step "one" to the end of the "alt" block "first"
      Then the steps in order are "two, three, one, four"
      And "one" is inside a branch of the "alt" block "first"

    Scenario: Out of a block, to the end of the sequence
      When I move the step "two" to the end of the sequence
      Then the steps in order are "one, three, four, two"
      And "two" is inside no block
      And the canvas breaks no rule of its kind

    Scenario: A block moves with everything in it
      When I move the "alt" block "first" to before the step "one"
      Then the steps in order are "two, three, one, four"
      And "three" is inside a branch of the "alt" block "first"
      And the canvas breaks no rule of its kind

    Scenario: A block moved to the end of the sequence
      When I move the "alt" block "first" to the end of the sequence
      Then the steps in order are "one, four, two, three"
      And the canvas breaks no rule of its kind

    Scenario: A move is one step to undo
      When I move the step "one" to before the step "two"
      And I undo
      Then the steps in order are "one, two, three, four"
      And "one" is inside no block

    Scenario: A new step goes where a row is
      When I add the message "zero" as row 0
      And I add the message "last" at the end of the "alt" block "first"
      Then the steps in order are "zero, one, two, three, last, four"
      And "last" is inside a branch of the "alt" block "first"
      And the canvas breaks no rule of its kind

    Scenario: A lifeline goes where another stands
      When I move the lifeline "b" to be the first
      Then the lifelines in order are "b, a"

  Rule: A class is a shape named by its name, and a relation a line with a label at each end

    Background:
      Given these classes as a canvas:
        """
        class PaymentUpload <<aggregate root>> {
          - id: UUID
          - status: UploadStatus
          + submit(): void
          + {static} of(merchantId: String): PaymentUpload
        }
        enum UploadStatus { RECEIVED, PROCESSING, DONE }
        interface CardRef { + id(): String }
        abstract class Card
        class UploadItem {
          - amount: Money
          - card: CardRef
        }

        PaymentUpload "1" *-- "1..*" UploadItem : items
        UploadItem --> CardRef : card
        VirtualCard ..|> CardRef
        Card <|-- VirtualCard
        """

    Scenario: It breaks no rule and comes back the same classes
      Then the canvas breaks no rule of its kind
      And made a diagram again they are the same classes

    Scenario: The numbers at the ends of a relation are the line's end labels
      Then the relation from "PaymentUpload" to "UploadItem" reads "1" at its start and "1..*" at its end

    Scenario: A class keeps its fields and methods as properties
      Then "PaymentUpload" has 2 "fields" and 2 "methods"

    Scenario: A class placed by hand keeps its place
      When I move "Card" by 300, 120
      Then made a diagram again "Card" is at 300, 120

    Scenario: A class nobody has placed says so, where 0, 0 would be a guess
      Then made a diagram again "UploadItem" has no place

  Rule: Classes written back into a canvas leave the rest of the canvas as it was
    The code view, the importers and the tools speak in classes and relations. What they write goes
    back into the canvas the classes came from.

    Background:
      Given these classes as a canvas:
        """
        class Order {
          - id: UUID
        }
        class OrderLine
        abstract class Entity
        Order *-- OrderLine : lines
        Order --|> Entity
        """

    Scenario: A class that keeps its name keeps its place and its look
      Given I move "Order" by 300, 120
      And "Order" is given the colour "blue"
      When the classes are written again as:
        """
        class Order {
          - id: UUID
          - total: Money
        }
        class OrderLine
        abstract class Entity
        Order *-- OrderLine : lines
        Order --|> Entity
        """
      Then "Order" is at 300, 120
      And "Order" still has the colour "blue"
      And "Order" has 2 "fields" and 0 "methods"
      And the canvas breaks no rule of its kind

    Scenario: A frame drawn round some classes stays
      Given a "frame" called "Billing" at 600, 0, 400 wide and 300 high
      When the classes are written again as:
        """
        class Order
        class OrderLine
        """
      Then there are 3 shapes on the canvas
      And the canvas breaks no rule of its kind

    Scenario: A class that is gone takes its relations with it
      When the classes are written again as:
        """
        class Order
        abstract class Entity
        Order --|> Entity
        """
      Then there are 3 shapes on the canvas
      And made a diagram again the relations are "Order inherit Entity"

    Scenario: A new class is given a place beside the others
      When the classes are written again as:
        """
        class Order
        class OrderLine
        abstract class Entity
        class Refund
        """
      Then no class is without a place
      And no two classes are in the same place

  Rule: Every kind of canvas the app has is known by its id

    Scenario: The four kinds
      Then the kinds of canvas are "freeform, system, sequence, class"
