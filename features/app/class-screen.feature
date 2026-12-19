Feature: The class diagram screen
  A class diagram is drawn on the same canvas as a free-form one. What the class screen adds is
  what classes need: five kinds to add, names that are unique, relations with a type, a panel for
  members, and files of before that still open.

  Background:
    Given I start a class diagram

  Rule: Classes are added, named and renamed

    Scenario: Add a class with its key and name it straight away
      When I press the key "1" and type "Order"
      Then I see the class "Order"
      And the saved diagram has the classes "class Order"

    Scenario: Each kind has its key
      When I press the key "2" and type "Payable"
      And I press the key "3" and type "Status"
      Then the saved diagram has the classes "interface Payable, enum Status"

    Scenario: Two classes cannot share a name
      Given I press the key "1" and type "Order"
      And I press the key "1" and type "Invoice"
      When I double-click "Invoice" and type "Order"
      Then I am told "There's already a class Order"
      And the saved diagram has the classes "class Order, class Invoice"

    Scenario: A name is an identifier
      Given I press the key "1" and type "Order"
      When I double-click "Order" and type "Order Line"
      Then I am told "Class names are letters, digits, _ and $ (no spaces)"
      And the saved diagram has the classes "class Order"

    Scenario: Duplicating a class gives the copy a name of its own
      Given I press the key "1" and type "Order"
      When I select "Order"
      And I press ⌘D
      Then the saved diagram has the classes "class Order, class OrderCopy"

  Rule: A line between two classes is a relation, and its type decides how it is drawn

    Background:
      Given I press the key "1" and type "Order"
      And I press the key "2" and type "Payable"
      And I drag "Payable" by 320, 0
      And I click empty canvas
      And I draw a line from the right of "Order" to "Payable"

    Scenario: A new relation is "uses", with an open arrow
      Then the saved diagram has the relations "Order assoc Payable"
      And the relation is drawn with an "open-arrow" at its end, and a "solid" line

    Scenario: Make it "implements": a dashed line to a hollow triangle
      When I make the relation "implement"
      Then the saved diagram has the relations "Order implement Payable"
      And the relation is drawn with a "triangle" at its end, and a "dashed" line

    Scenario: Changing its type is one undo step
      Given I make the relation "implement"
      When I undo
      Then the saved diagram has the relations "Order assoc Payable"

    Scenario: A number at each end, from the panel
      When I give the relation "1" at its start and "0..*" at its end
      Then the saved diagram has the relations "Order 1 assoc 0..* Payable"

    Scenario: Deleting a class takes its relations with it
      When I select "Payable"
      And I press Delete
      Then the saved diagram has the classes "class Order"
      And the saved diagram has no relations
      And I see 1 shape

  Rule: Members are edited in the panel

    Scenario: Add a field and a method by typing one line each
      Given I press the key "1" and type "Order"
      When I add the field "- total: Money"
      And I add the method "cancel(reason: String)"
      Then the class "Order" reads "Order | - total: Money | + cancel(reason: String)"

    Scenario: A member whose type is another class on the canvas stands out, for as long as that class is there
      Given I press the key "1" and type "Money"
      And I press the key "1" and type "Order"
      When I add the field "- total: Money"
      Then the type of "total" in "Order" is marked as a class
      When I select "Money"
      And I press Delete
      Then the type of "total" in "Order" is not marked as a class

  Rule: A class diagram saved before it was a canvas still opens, and is saved as a canvas from then on

    Scenario: An older file
      When I open this file:
        """
        { "version": 4, "kind": "class", "meta": { "title": "Before" },
          "model": { "classes": [ { "name": "Card", "kind": "abstract", "fields": [ { "vis": "-", "name": "pan", "type": "String" } ], "methods": [] },
                                  { "name": "VirtualCard", "kind": "class", "fields": [], "methods": [] } ],
                     "relations": [ { "id": "r1", "from": "VirtualCard", "to": "Card", "type": "inherit" } ] },
          "layout": { "positions": { "Card": { "x": 40, "y": 40 }, "VirtualCard": { "x": 40, "y": 280 } } } }
        """
      Then I see the class "Card"
      And the saved diagram has the classes "abstract Card, class VirtualCard"
      And the saved diagram has the relations "VirtualCard inherit Card"
      And the saved diagram is a canvas of the "class" kind
