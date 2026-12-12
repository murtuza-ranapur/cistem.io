Feature: On a phone
  The app is used on a narrow touch screen too. What you need stays on the screen, and what you
  touch is sized for a finger, however far the diagram is zoomed out.

  Rule: The style toolbar stays on the screen where the details panel lies along the bottom

    A phone has a bar along the bottom in place of this toolbar. A window a little wider (a small
    tablet, a narrow browser window) still has the toolbar, with the details panel under the canvas.

    Background:
      Given I am on a small tablet
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: Selecting a shape shows the whole toolbar
      When I tap "Orders"
      Then the style toolbar is showing
      And the whole style toolbar is on the screen

    Scenario: A line's longer toolbar fits too
      When I tap the line "reads"
      Then the style toolbar is showing
      And the whole style toolbar is on the screen
      And the style toolbar does not cover the line "reads"

  Rule: A dialog's buttons stay on the screen

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: Every button in the import and export dialog can be reached
      When I open the import and export dialog
      Then every button in the dialog is on the screen

  Rule: A line is picked up by a band the size of a finger, whatever the zoom

    Background:
      Given I am on a phone
      And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

    Scenario: Zoomed far out, a tap just beside the line still selects it
      Given the diagram is zoomed out to a quarter size or less
      When I tap 10 pixels below the line "reads"
      Then the line is selected

    Scenario: A tap well clear of the line selects nothing
      Given the diagram is zoomed out to a quarter size or less
      When I tap 40 pixels below the line "reads"
      Then nothing is selected
