Feature: The drawn box
  A shape's stored place and size are what the user chose, and nothing overwrites them. Where it
  is drawn, and how big, is worked out: at least what the user chose, and big enough for what it
  has to show. One rule for every shape. For a container, what it has to show includes the
  shapes inside it.

  The core cannot measure text, so whoever draws tells it how big a label is. Here a label is
  8 wide for each letter and 20 high, and a plain shape keeps a margin of 8 around its content.

  Background:
    Given an empty canvas
    And the plain shapes
    And text is measured as 8 wide for each letter and 20 high

  Rule: A shape is drawn at least as big as the user chose, and big enough for its label

    Scenario: A short label fits, so the shape is drawn as the user sized it
      Given a "rectangle" called "Orders" at 0, 0
      Then "Orders" is drawn 120 wide and 60 high

    Scenario: A long label makes the shape wider
      # 30 letters x 8 = 240, plus a margin of 8 each side
      Given a "rectangle" called "A rectangle with a long label." at 0, 0
      Then "A rectangle with a long label." is drawn 256 wide and 60 high

    Scenario: The stored size is not touched
      Given a "rectangle" called "A rectangle with a long label." at 0, 0
      Then "A rectangle with a long label." is 120 wide and 60 high

    Scenario: A shape the user made big stays big
      Given a "rectangle" called "Orders" at 0, 0
      When I resize "Orders" to 400 by 300
      Then "Orders" is drawn 400 wide and 300 high

    Scenario: A shape cannot be drawn smaller than its label
      # 6 letters x 8 = 48, plus 16; 20 high, plus 16
      Given a "rectangle" called "Orders" at 0, 0
      When I resize "Orders" to 10 by 10
      Then "Orders" is drawn 64 wide and 36 high
      And "Orders" is 10 wide and 10 high

    Scenario: Shortening the label lets the shape go back to the size the user chose
      Given a "rectangle" called "A rectangle with a long label." at 0, 0
      When I label "A rectangle with a long label." "Short"
      Then "A rectangle with a long label." is drawn 120 wide and 60 high

    Scenario: A shape with no label is drawn as sized
      Given a "rectangle" with no label called "Box" at 0, 0
      Then "Box" is drawn 120 wide and 60 high

    Scenario: A diamond needs twice the room, because its content sits in the middle half
      # 240 across the middle half means 480 in all; 20 down the middle half means 40, less than the 60 chosen
      Given a "diamond" called "A diamond with quite long text" at 0, 0
      Then "A diamond with quite long text" is drawn 480 wide and 60 high

    Scenario: A cylinder leaves room for its rim
      # the content starts 28 down and stops 12 from the bottom: 20 of label needs 60
      Given a "cylinder" called "DB" at 0, 0
      When I resize "DB" to 120 by 30
      Then "DB" is drawn 120 wide and 60 high

    Scenario: A line attached to a shape meets it where it is drawn
      Given a "rectangle" called "A rectangle with a long label." at 0, 0
      And a "rectangle" called "Ship" at 400, 0
      When I draw an "arrow" called "then" from "A rectangle with a long label." to "Ship"
      Then "then" is drawn from 256, 30 to 400, 30

  Rule: A container is drawn big enough for what is inside it

    A frame keeps 12 clear around what it holds, and 28 at the top for its title.

    Background:
      Given a "frame" with no label called "AWS" at 0, 0, 400 wide and 300 high

    Scenario: A shape well inside changes nothing
      Given a "rectangle" called "API" at 100, 100 inside "AWS"
      Then "AWS" is drawn at 0, 0, 400 wide and 300 high

    Scenario: A shape sticking out to the right makes the frame wider
      # the shape ends at 470; the frame keeps 12 clear
      Given a "rectangle" called "API" at 350, 100 inside "AWS"
      Then "AWS" is drawn at 0, 0, 482 wide and 300 high

    Scenario: A shape sticking out to the left moves the frame's drawn edge, not its stored place
      Given a "rectangle" called "API" at -50, 100 inside "AWS"
      Then "AWS" is drawn at -62, 0, 462 wide and 300 high
      And "AWS" is at 0, 0

    Scenario: A shape sticking out above leaves room for the title
      Given a "rectangle" called "API" at 100, 10 inside "AWS"
      Then "AWS" is drawn at 0, -18, 400 wide and 318 high

    Scenario: A frame the user stretched stays stretched
      Given a "rectangle" called "API" at 100, 100 inside "AWS"
      When I resize "AWS" to 900 by 700
      Then "AWS" is drawn at 0, 0, 900 wide and 700 high

    Scenario: A shape that grew for its label pushes the frame too
      # drawn 256 wide from 200, so it ends at 456
      Given a "rectangle" called "A rectangle with a long label." at 200, 100 inside "AWS"
      Then "AWS" is drawn at 0, 0, 468 wide and 300 high

    Scenario: Frames inside frames each make room
      Given a "frame" with no label called "VPC" at 300, 100 inside "AWS"
      And a "rectangle" called "API" at 500, 150 inside "VPC"
      # API ends at 620; VPC covers it to 632; AWS covers VPC to 644
      Then "VPC" is drawn at 300, 100, 332 wide and 122 high
      And "AWS" is drawn at 0, 0, 644 wide and 300 high

    Scenario: Taking the shape out lets the frame go back
      Given a "rectangle" called "API" at 350, 100 inside "AWS"
      When I take "API" out of its container
      Then "AWS" is drawn at 0, 0, 400 wide and 300 high

    Scenario: An empty frame is drawn as the user sized it
      Then "AWS" is drawn at 0, 0, 400 wide and 300 high

  Rule: A line's box is the one around its ends and its bends

    Scenario: A straight line
      When I draw an "arrow" called "axis" from 0, 500 to 600, 500
      Then "axis" is drawn at 0, 500, 600 wide and 0 high

    Scenario: A line that runs up and to the left
      When I draw an "arrow" called "back" from 300, 400 to 100, 250
      Then "back" is drawn at 100, 250, 200 wide and 150 high

    Scenario: Bends count
      Given there is an "arrow" called "axis" from 0, 500 to 600, 500
      When I bend "axis" through "300,420 300,560"
      Then "axis" is drawn at 0, 420, 600 wide and 140 high

  Rule: A dropped shape lands in the deepest container under the pointer

    Background:
      Given a "frame" with no label called "AWS" at 0, 0, 400 wide and 300 high
      And a "frame" with no label called "VPC" at 50, 50, 200 wide and 150 high, inside "AWS"
      And a "rectangle" called "API" at 80, 90 inside "VPC"
      And a "rectangle" called "Loose" at 600, 0

    Scenario: Over a frame
      Then the container at 350, 250 is "AWS"

    Scenario: Over a frame inside a frame, the inner one wins
      Then the container at 100, 180 is "VPC"

    Scenario: Over empty canvas
      Then there is no container at 800, 800

    Scenario: A shape that cannot contain is never the answer
      Then there is no container at 650, 30

    Scenario: A frame cannot be dropped into itself, or into something inside it
      When I note where everything is drawn
      Then dropping "AWS" at 100, 180 would put it in no container
      And dropping "VPC" at 100, 180 would put it in "AWS"

    Scenario: A shape can be dragged out, because frames are judged from before the drag
      When I note where everything is drawn
      And I move "API" by 600, 0
      # the frames have grown to follow it, so judged now it would still be inside
      Then judged where things are now, the container at 700, 110 is "VPC"
      But dropping "API" at 700, 110 would put it in no container

  Rule: A drag is several edits and one step

    Background:
      Given a "frame" with no label called "AWS" at 0, 0, 400 wide and 300 high
      And a "rectangle" called "API" at 100, 100 inside "AWS"
      And a "rectangle" called "Loose" at 600, 0

    Scenario: Drag a shape out of its container
      When I drag "API" by 600, 0 out of its container
      Then "API" is at 700, 100
      And "API" is not inside anything

    Scenario: One undo puts it back where it was, inside
      When I drag "API" by 600, 0 out of its container
      And I undo
      Then "API" is at 100, 100
      And "API" is inside "AWS"

    Scenario: Drag a shape into a container
      When I drag "Loose" by -400, 100 into "AWS"
      Then "Loose" is at 200, 100
      And "Loose" is inside "AWS"

    Scenario: If one of the edits is refused, none of them happens
      When I try to drag "API" by 600, 0 into "Loose"
      Then the edit is refused because '"Loose" cannot contain other shapes'
      And "API" is at 100, 100
      And "API" is inside "AWS"
