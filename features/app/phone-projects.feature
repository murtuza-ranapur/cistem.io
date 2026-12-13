Feature: Projects on a phone
  On a narrow screen the title opens the projects as a sheet from the bottom: every project, the
  diagrams in the one that is open, and a way to start a new diagram or project. It is also how you
  switch diagrams, since there is no row of tabs. Each diagram and project has three dots that are
  always there to see, and what they offer comes up as a sheet of its own. On a wide screen the
  projects are a panel from the left and a menu is a small pop-up, as before.

  Rule: The title opens the projects as a sheet

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: The projects come up from the bottom
      When I tap the title
      Then the "Projects" sheet is open
      And the sheet reaches the bottom of the screen
      And the sheet lists the diagrams "Style" and "Untitled system"

    Scenario: A tap outside puts it away
      Given I tap the title
      When I tap above the sheet
      Then no sheet is open

    Scenario: Switch to another diagram and back
      When I tap the title and pick the diagram "Untitled system"
      Then no sheet is open
      And the title reads "Untitled system"
      When I tap the title and pick the diagram "Style"
      Then the title reads "Style"
      And I see the shape "Orders"

    Scenario: Start a new diagram
      When I start a new "Sequence" diagram from the projects
      Then no sheet is open
      And the title reads "Untitled sequence"

    Scenario: Start a new project
      Given I tap the title
      When I tap "New project" in the sheet
      And I answer "Payments"
      And I tap the title
      Then the sheet lists the projects "Payments" and "My diagrams"

  Rule: The three dots are in plain sight and big enough for a finger

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      And I tap the title

    Scenario: Every diagram and project shows its dots
      Then the dots beside the diagram "Style" are showing and at least 44 px across
      And the dots beside the project "My diagrams" are showing and at least 44 px across

    Scenario: A diagram's dots bring up what you can do with it
      When I tap the dots beside the diagram "Untitled system"
      Then the "Untitled system" sheet is open
      And it offers "Open", "Move to project" and "Delete diagram…"
      And every row of it is at least 44 px tall

    Scenario: Rename the diagram you are on
      Given I tap the dots beside the diagram "Style"
      When I choose "Rename" from the sheet
      And I answer "Checkout"
      Then the title reads "Checkout"

    Scenario: Delete a diagram, after being asked
      Given I tap the dots beside the diagram "Untitled system"
      When I choose "Delete diagram…" from the sheet
      And I confirm
      And I tap the title
      Then the sheet lists the diagram "Style" only

    Scenario: Move a diagram to another project
      Given there is another project "Payments"
      And I tap the dots beside the diagram "Style"
      When I choose "Move to project" from the sheet
      And I choose "Payments" from the sheet
      Then no sheet is open
      And the title reads "Untitled system"
      And the project "Payments" holds the diagram "Style"

    Scenario: A project's dots bring up what you can do with it
      When I tap the dots beside the project "My diagrams"
      Then the "My diagrams" sheet is open
      And it offers "Rename", "Export project" and "Delete project…"

  Rule: Every menu on a phone is a sheet, and on a wide screen still a pop-up

    Scenario: "more" comes up from the bottom
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I tap the "More" button
      Then the "More" sheet is open
      And every row of it is at least 44 px tall

    Scenario: On a wide screen the projects are a panel and a menu is a pop-up
      Given a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      When I open the projects panel
      Then the projects are a panel down the left side
      When I click the dots beside the diagram "Style"
      Then a small menu pops up beside them, and no sheet is open
