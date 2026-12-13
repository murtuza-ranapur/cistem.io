Feature: The load switch on a phone
  A system diagram can show its load model: how full each component is, and a verdict. On a wide
  screen a toolbar button switches it. A narrow screen has no toolbar, so the switch is where the
  verdict goes: a quiet chip above the bottom bar on the left. Switched on, the chip is the
  verdict, and tapping it offers where the load is set and a way to switch it off again.

  Background:
    Given I am on a phone
    And a free-form diagram with "Orders" and "Ledger" joined by a line "reads"

  Rule: Off, the chip switches load on

    Scenario: A system diagram shows the chip, bottom left, a finger tall
      When I start a new "System" diagram from the projects
      Then the load chip reads "Show load"
      And the load chip floats above the bar on the left and is at least 44 px tall

    Scenario: A tap switches load on and the chip becomes the verdict
      Given I start a new "System" diagram from the projects
      When I tap the load chip
      Then the bar's verdict starts with "Handles it"
      And there is no load chip

    Scenario: Other kinds of diagram have no load chip
      Then there is no load chip

  Rule: On, the verdict opens what load offers

    Background:
      Given I start a new "System" diagram from the projects
      And I tap the load chip

    Scenario: Tap the verdict
      When I tap the verdict
      Then the "Load" sheet is open
      And it offers "Peak load: 1.0k rps", "Go to the clients" and "Hide load"

    Scenario: Hide load from there
      Given I tap the verdict
      When I choose "Hide load" from the sheet
      Then the load chip reads "Show load"

    Scenario: Go to the clients opens their details, ready to set the load
      Given I tap the verdict
      When I choose "Go to the clients" from the sheet
      Then the "Details" sheet is open

  Rule: The same switch is under "more"

    Scenario: Show load is a ticked row
      Given I start a new "System" diagram from the projects
      When I tap the "More" button
      And I choose "Show load" from the sheet
      Then the bar's verdict starts with "Handles it"
