Feature: Pictures on the canvas
  Paste a picture (⌘V) or drop one onto the canvas, or pick one from the Image tile, and it becomes
  an image shape. Pictures are shrunk so the diagram stays small to save and share.

  Background:
    Given I start a free-form diagram

  Scenario: Paste a picture
    When I paste a 400 by 200 picture
    Then I see 1 picture
    And the picture is stored in the diagram
    And the picture keeps its proportions, 320 by 160

  Scenario: Drop a picture onto the canvas
    When I drop a 300 by 300 picture onto the canvas
    Then I see 1 picture

  Scenario: A big picture is shrunk
    When I paste a 3000 by 1500 picture
    Then the stored picture is at most 1600 wide

  Scenario: An SVG is not added
    When I paste an SVG picture
    Then I see 0 pictures
    And I am told "Only PNG, JPEG, WebP and GIF pictures can be added"

  Scenario: Pasting is one undo step
    When I paste a 400 by 200 picture
    And I undo
    Then I see 0 pictures
