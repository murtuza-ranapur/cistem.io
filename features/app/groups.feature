Feature: Selecting several shapes, and groups
  Press and hold on empty canvas, then drag, to draw a selection box; a quick drag still pans.
  Shapes in a group act as one: a click selects the whole group and dragging moves it. To change
  one shape of a group, click it again (as draw.io does) or ⌘-click it (as Figma does); Escape
  goes back to the group.

  Background:
    Given a free-form diagram with:
      | label    | kind      | x   | y   | width | height | group |
      | Orders   | rectangle | 0   | 0   | 120   | 60     | g1    |
      | Payments | rectangle | 200 | 0   | 120   | 60     | g1    |
      | Ledger   | rectangle | 0   | 200 | 120   | 60     |       |
      | Audit    | rectangle | 200 | 200 | 120   | 60     |       |

  Rule: A selection box takes what it touches

    Scenario: Press, hold, then drag a box
      When I press and hold on empty canvas, then drag a box over "Ledger" and "Audit"
      Then the selection is "Ledger, Audit"

    Scenario: A quick drag on empty canvas still pans
      When I quickly drag on empty canvas
      Then the view has panned
      And nothing is selected

    Scenario: A box that touches one shape of a group takes the whole group
      When I press and hold on empty canvas, then drag a box over "Orders" and "Ledger"
      Then the selection is "Orders, Payments, Ledger"

    Scenario: Shift-click adds a shape to the selection
      When I click "Ledger"
      And I shift-click "Audit"
      Then the selection is "Ledger, Audit"

  Rule: Several shapes can be grouped, and ungrouped

    Scenario: Group the selection with ⌘G
      When I press and hold on empty canvas, then drag a box over "Ledger" and "Audit"
      And I press ⌘G
      Then "Ledger" and "Audit" are in one group

    Scenario: Group from the panel
      When I click "Ledger"
      And I shift-click "Audit"
      And I choose "Group (⌘G)" in the panel
      Then "Ledger" and "Audit" are in one group

    Scenario: Ungroup with ⇧⌘G
      When I click "Orders"
      And I press ⇧⌘G
      Then "Orders" is in no group
      And "Payments" is in no group

    Scenario: Grouping is one undo step
      When I click "Ledger"
      And I shift-click "Audit"
      And I press ⌘G
      And I undo
      Then "Ledger" is in no group

  Rule: A group acts as one, and its shapes can still be changed one by one

    Scenario: Clicking a shape in a group selects the whole group
      When I click "Orders"
      Then the selection is "Orders, Payments"

    Scenario: Dragging a grouped shape moves the whole group
      When I drag "Orders" by 80, 80
      Then "Orders" is no longer at 0, 0
      And "Payments" is no longer at 200, 0

    Scenario: Click again to pick one shape out of its group
      When I click "Orders"
      And I click "Orders"
      Then the selection is "Orders"

    Scenario: ⌘-click goes straight to the shape
      When I ⌘-click "Payments"
      Then the selection is "Payments"

    Scenario: A shape picked out of its group moves on its own
      When I ⌘-click "Orders"
      And I drag "Orders" by 80, 80
      Then "Orders" is no longer at 0, 0
      And "Payments" stayed at 200, 0
      And "Orders" and "Payments" are in one group

    Scenario: A shape picked out of its group can be resized on its own
      When I ⌘-click "Orders"
      And I drag the e handle of "Orders" by 80, 0
      Then "Orders" is now 200 wide and 60 high
      And "Payments" is now 120 wide and 60 high

    Scenario: Escape goes back from the shape to its group
      When I ⌘-click "Orders"
      And I press Escape
      Then the selection is "Orders, Payments"

    Scenario: Deleting a picked-out shape leaves the rest of the group
      When I ⌘-click "Orders"
      And I press Delete
      Then I see 3 shapes
