Feature: The logo
  The cistem.dev mark is in the header and is the page's icon. On a light surface it keeps its own
  colours; on a dark one it is a shade of white, so it never disappears into the background.

  Background:
    Given I start a free-form diagram

  Scenario: The mark is in the header, in its own colours
    Then the header shows the cistem.dev mark
    And the mark's arcs are drawn in the logo's own colours

  Scenario: In the dark theme the mark is a shade of white
    When the browser is in its dark theme
    Then the mark's arcs are a shade of white

  Scenario: The page has an icon, and the icon follows the browser's theme
    Then the page's icon is the mark on a rounded tile
    And the icon has a light tile by day and a dark tile at night
