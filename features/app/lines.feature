Feature: Lines in free-form diagrams
  Drag from the dot on a shape's side to draw a line. Let go on another shape and the line joins
  them; let go on empty canvas and its end is loose. Every end that is attached sits in the middle
  of a side: the side that faces the rest of the line, and it moves to another side when the
  shapes do.

  Background:
    Given a free-form diagram with "Orders" at 0, 0, "Payments" at 400, 0 and "Ledger" at 400, 300

  Rule: A line is drawn from a shape's dot

    Scenario: Join two shapes
      When I draw a line from the right of "Orders" to "Payments"
      Then "Orders" and "Payments" are joined by a line
      And the line leaves "Orders" from the right
      And the line enters "Payments" from the left

    Scenario: The end goes on the side that faces where the line comes from
      When I draw a line from the bottom of "Payments" to "Ledger"
      Then the line enters "Ledger" from the top

    Scenario: The ends follow when a shape is moved round the other
      Given I draw a line from the right of "Orders" to "Payments"
      And I click empty canvas
      When I drag "Orders" by 0, 300
      Then the line leaves "Orders" from the top
      And the line enters "Payments" from the bottom

    Scenario: Let go on empty canvas for a loose end
      When I draw a line from the bottom of "Orders" to empty canvas below it
      Then the line starts at "Orders" and ends loose

    Scenario: A line from the palette is attached to nothing
      When I add a line from the palette
      Then the line is attached to nothing

    Scenario: Undo a line
      When I draw a line from the right of "Orders" to "Payments"
      And I undo
      Then there are no lines

  Rule: A line follows its shapes

    Scenario: Moving a shape takes the line's end with it
      Given I draw a line from the right of "Orders" to "Payments"
      When I drag "Payments" by 0, 200
      Then the line is drawn up to "Payments"

    Scenario: Deleting one shape leaves the line with a loose end
      Given I draw a line from the right of "Orders" to "Payments"
      When I select "Payments"
      And I press Delete
      Then the line starts at "Orders" and ends loose

    Scenario: Deleting the other shape too deletes the line
      Given I draw a line from the right of "Orders" to "Payments"
      When I select "Payments"
      And I press Delete
      And I select "Orders"
      And I press Delete
      Then there are no lines

  Rule: A selected line can be labelled, bent and re-attached

    Background:
      Given I draw a line from the right of "Orders" to "Payments"
      And I click empty canvas

    Scenario: Label a line
      When I double-click the line and type "pays"
      Then I see the line labelled "pays"

    Scenario: Bend a line by dragging its middle
      When I select the line
      And I drag the middle of the line up by 100
      Then the line has 1 bend

    Scenario: A bend is one undo step
      When I select the line
      And I drag the middle of the line up by 100
      And I undo
      Then the line has 0 bends

    Scenario: Double-click a bend to remove it
      When I select the line
      And I drag the middle of the line up by 100
      And I double-click the bend
      Then the line has 0 bends

    Scenario: Straighten a line from the panel
      When I select the line
      And I drag the middle of the line up by 100
      And I choose "Straighten" for the line
      Then the line has 0 bends

    Scenario: Drag the end onto another shape
      When I select the line
      And I drag the end of the line onto "Ledger"
      Then the line ends at "Ledger"

    Scenario: Drag the end off onto empty canvas
      When I select the line
      And I drag the end of the line to empty canvas below "Payments"
      Then the line ends loose

    Scenario: A dot stays reachable where a line is already attached
      When I draw a line from the right of "Orders" to "Ledger"
      Then there are 2 lines
