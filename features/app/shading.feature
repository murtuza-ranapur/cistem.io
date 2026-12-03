Feature: Shaded faces
  A 3D shape, like a cylinder, has a face drawn a shade off its fill, so it reads as 3D even when its
  line and fill are the same colour. The shade is darker in the light theme and lighter in the dark
  one, and it keeps that step whatever colour the shape is given.

  Background:
    Given a free-form diagram with a cylinder "Orders DB"

  Scenario: In the light theme the top is darker than the body
    Given the light theme
    Then the top of "Orders DB" is darker than its body

  Scenario: In the dark theme the top is lighter than the body
    Given the dark theme
    Then the top of "Orders DB" is lighter than its body

  Scenario: Coloured, the top keeps its shade
    Given the light theme
    When I click "Orders DB"
    And I choose "blue" for "color"
    And I choose "solid" for "fillMode"
    Then the top of "Orders DB" is darker than its body

  Scenario: With no fill, the top still has a faint shade
    Given the light theme
    When I click "Orders DB"
    And I choose "outline" for "fillMode"
    Then the top of "Orders DB" is darker than its body
