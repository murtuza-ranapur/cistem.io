Feature: The top of the screen on a phone
  On a narrow screen the canvas has the whole screen. There is no bar across the top: the diagram's
  title is a chip floating at the top left, and undo, redo and "more" are a pill at the top right.
  The title opens the projects and their diagrams, in place of the row of tabs (see "Projects on a
  phone"); everything else in the toolbar is under "more". On a wide screen nothing changes.

  Rule: The canvas has the whole screen, and the top floats over it

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: No bar across the top, and the tabs are gone
      Then the canvas has the whole screen
      And the title floats at the top left and undo at the top right, with the canvas showing between them
      And nothing runs off the side of the screen

    Scenario: Undo and redo stay in reach
      Given I tap "Orders"
      And I drag my finger from "Orders" by 60, 90
      When I tap the "Undo" button
      Then "Orders" has not moved

    Scenario: The shapes palette starts closed, out of the way
      Then the shapes palette is closed

  Rule: The rest of the toolbar is under "more"

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: Fit to view
      Given I drag my finger from empty canvas by 150, 200
      And I note where the view is
      When I choose "Fit to view" under more
      Then the view has moved

    Scenario: Export or import
      When I choose "Export or import" under more
      Then the import and export dialog is open

    Scenario: The details panel
      When I choose "Details panel" under more
      And I tap "Orders"
      Then the details panel is showing

  Rule: A wide screen is as it was

    Scenario: Tabs and the whole toolbar, and no "more"
      Given a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      Then the tabs are showing
      And the "Fit to view" button is showing
      And there is no "more" button
      And the shapes palette is open

  Rule: The pill is even: each icon sits in the middle of its button

    Scenario: Undo, redo and more are centred, with the same space at both ends
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"
      Then each icon in the top pill is in the middle of its button
      And the space before the first icon equals the space after the last
