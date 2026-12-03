Feature: Text, labels on several lines, where a label sits, and block arrows
  Text is a shape that takes only the text style: no border, no fill. Any label can run over
  several lines (Shift+Enter starts a new one, and a long label wraps to its box). A label can sit
  inside at the top, middle or bottom, or outside above or below. A block arrow is one more shape.

  Background:
    Given I start a free-form diagram

  Rule: Text stands on its own

    Scenario: Text has no border or fill
      When I add a text and label it "Inputs"
      Then "Inputs" is a "text"
      And "Inputs" has no border

    Scenario: The toolbar's colour colours text
      When I add a text and label it "Note"
      And I choose "red" for "color"
      Then "Note" stores the style "textColor" "red"

  Rule: A label can run over several lines

    Scenario: Shift+Enter starts a new line
      When I add a rectangle and label it on two lines "Feed" and "Forward"
      Then "Feed" is stored with the label "Feed\nForward"
      And the label of "Feed" is drawn in 2 lines

    Scenario: A long label wraps to its box
      When I add a rectangle and label it "Masked multi-head attention over the decoder"
      Then the label of "Masked" is drawn in more than 1 line

  Rule: A label sits where its style puts it

    Scenario: A label below its shape
      When I add a cylinder and label it "Historic Data"
      And I choose "below" for "labelPosition"
      Then "Historic Data" stores the style "labelPosition" "below"
      And the label of "Historic Data" is drawn below its shape

  Rule: A block arrow is a shape like any other

    Scenario: Add a block arrow
      When I add a "block arrow" and label it "Next"
      Then "Next" is a "block-arrow"
