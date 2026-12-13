Feature: The logo
  The cistem.dev mark is in the header and is the page's icon. On a light surface it keeps its own
  colours, indigo arcs over deep navy peaks; on a dark one it is drawn in lighter indigos, so it
  never disappears into the background.

  Background:
    Given I start a free-form diagram

  Scenario: The mark is in the header, in its own colours
    Then the header shows the cistem.dev mark
    And the mark's arcs are drawn in the logo's own colours

  Scenario: In the dark theme the mark is a lighter indigo
    When the browser is in its dark theme
    Then the mark's arcs are the lighter indigo
    And the mark's peaks are not the deep navy

  Scenario: The page has an icon: the mark on a deep navy tile
    Then the page's icon is the mark on a rounded tile
    And the icon's tile is the brand's deep navy
