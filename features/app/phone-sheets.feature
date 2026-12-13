Feature: Sheets on a phone
  On a narrow screen, the details of what is selected and the things to add come up from the bottom
  as sheets. A sheet is dragged by its top: up to make it taller, down to make it shorter or put it
  away. The details sheet leaves the canvas in use behind it; the sheet of things to add dims the
  screen until you pick one. While the details sheet is up the bottom bar is away, so nothing lies
  over it, and the sheet's head has duplicate and delete in its place.

  Background:
    Given I am on a phone
    And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

  Rule: Things to add come up as a sheet, and it goes away once you pick

    Scenario: Add opens the sheet from the bottom
      When I tap "Add" on the bar
      Then the "Shapes" sheet is open
      And the sheet reaches the bottom of the screen

    Scenario: Picking a shape adds it and puts the sheet away
      Given I tap "Add" on the bar
      When I pick "diamond" from the sheet
      Then no sheet is open
      And the diagram has 3 shapes and 1 line

    Scenario: A tap outside puts it away
      Given I tap "Add" on the bar
      When I tap above the sheet
      Then no sheet is open
      And the diagram has 2 shapes and 1 line

  Rule: The details sheet rests a little under half way, with the canvas in use behind it

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      And I tap "Orders"
      And I tap "Details" on the bar

    Scenario: It rests under half way, and the bottom bar gets out of its way
      Then the "Details" sheet is open
      And the sheet covers less than half the screen
      And the bottom bar is away

    Scenario: What is selected stays clear of it
      Then "Orders" is above the sheet

    Scenario: The canvas behind it still works
      When I tap "Ledger"
      Then the "Details" sheet is open
      And the sheet shows "Ledger"

    Scenario: Typing in it changes the shape
      When I change its label in the panel to "Orders API"
      Then I see the shape "Orders API"

    Scenario: Drag it up to fill the screen, and back down
      When I drag the sheet up
      Then the sheet fills the screen
      When I drag the sheet down
      Then the sheet covers less than half the screen

    Scenario: Drag it down again to put it away
      When I drag the sheet down
      Then no sheet is open

    Scenario: Its close button puts it away
      When I tap the sheet's close button
      Then no sheet is open
      And the bottom bar is back

    Scenario: Letting go of the selection puts it away
      When I tap an empty part of the canvas
      Then no sheet is open
      And the bottom bar is back

  Rule: The sheet's head has what the bar offered: duplicate and delete, as plain icons

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      And I tap "Orders"
      And I tap "Details" on the bar

    Scenario: There is one delete, and it is not a red block
      Then the sheet has one "Delete" button, with no fill

    Scenario: Delete removes what is selected and puts the sheet away
      When I tap "Delete" in the sheet's head
      Then no sheet is open
      And I do not see the shape "Orders"
      And the bottom bar is back

    Scenario: Duplicate makes a copy and keeps the sheet up
      When I tap "Duplicate" in the sheet's head
      Then the diagram has 3 shapes and 1 line
      And the "Details" sheet is open

  Rule: A wide screen has panels, not sheets

    Scenario: The details panel stands beside the canvas
      Given I am on a wide screen
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I click "Orders"
      Then the details panel is showing
      And no sheet is open
