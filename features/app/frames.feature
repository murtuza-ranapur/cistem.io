Feature: Resizing shapes and putting them in frames
  A selected shape has eight handles: drag one and the edges it touches move while the others
  stay. A frame holds shapes: drag a shape onto it and the shape goes inside; drag it off and it
  leaves. Moving a frame moves what is inside it.

  Handle drags are in canvas units, so the numbers hold at any zoom. Edges land on the canvas's
  8-unit grid.

  Background:
    Given a free-form diagram with:
      | label  | kind      | x   | y   | width | height | inside |
      | AWS    | frame     | 0   | 0   | 400   | 300    |        |
      | API    | rectangle | 40  | 60  | 120   | 60     | AWS    |
      | Orders | rectangle | 600 | 0   | 120   | 60     |        |

  Rule: A shape is resized by its handles

    Scenario: Drag the right handle to make a shape wider
      When I drag the e handle of "Orders" by 80, 0
      Then "Orders" now starts at 600, 0
      And "Orders" is now 200 wide and 60 high

    Scenario: Drag the left handle: the right edge stays where it was
      When I drag the w handle of "Orders" by -80, 0
      Then "Orders" now starts at 520, 0
      And "Orders" is now 200 wide and 60 high

    Scenario: Drag a corner to change both
      When I drag the se handle of "Orders" by 80, 44
      Then "Orders" is now 200 wide and 104 high

    Scenario: A shape cannot be made smaller than a handle's reach
      When I drag the e handle of "Orders" by -400, 0
      Then "Orders" is now 16 wide and 60 high

    Scenario: A resize is one undo step
      When I drag the se handle of "Orders" by 80, 40
      And I undo
      Then "Orders" is now 120 wide and 60 high

    Scenario: Resizing a frame from the left leaves what is inside it where it is
      When I drag the w handle of "AWS" by -80, 0
      Then "AWS" now starts at -80, 0
      And "API" now starts at 40, 60

  Rule: A shape dragged onto a frame goes inside it, and leaves when dragged off

    Scenario: Drag a shape into a frame
      When I drag "Orders" into "AWS"
      Then "Orders" is in the frame "AWS"

    Scenario: Drag a shape out of its frame
      When I drag "API" out of its frame to empty canvas
      Then "API" is in no frame

    Scenario: Moving a shape within its frame keeps it there
      When I drag "API" by 40, 40
      Then "API" is in the frame "AWS"

    Scenario: Dragging into a frame is one undo step
      When I drag "Orders" into "AWS"
      And I undo
      Then "Orders" is in no frame
      And "Orders" now starts at 600, 0

    Scenario: A shape dragged from the palette onto a frame goes inside it
      When I drag a rectangle from the palette into "AWS"
      Then a new rectangle is in the frame "AWS"

  Rule: A frame takes what is inside it along, and can be deleted with or without it

    Scenario: Moving a frame moves what is inside it
      When I drag "AWS" by 80, 0
      Then "API" has moved right

    Scenario: Deleting a frame keeps what was inside it
      When I select "AWS"
      And I press Delete
      Then I see 2 shapes
      And "API" is in no frame

    Scenario: Delete a frame with its contents
      When I delete "AWS" with its contents
      Then I see 1 shape
