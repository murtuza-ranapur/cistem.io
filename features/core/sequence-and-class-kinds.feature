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

  Rule: Every kind of canvas the app has is known by its id

    Scenario: The four kinds
      Then the kinds of canvas are "freeform, system, sequence, class"
