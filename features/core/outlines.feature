Feature: Outlines
  What a kind of shape looks like is data, not code. Its outline is a list of steps (move, line,
  curve, arc, close), and every position in it is a Measure: a fraction of the shape's size plus
  a fixed distance. So one outline serves every size, and the parts that should not stretch don't.

  Outlines are shown here the way a browser draws them: M is move, L is line, A is arc
  (two radii, then three settings, then where it ends), C is curve, Z closes the piece.
  A shape here is 120 wide and 60 high until a scenario resizes it.

  Background:
    Given an empty canvas
    And the plain shapes

  Rule: An outline is worked out for each shape from its place and size

    Scenario: A rectangle
      Given a "rectangle" called "Box" at 0, 0
      Then the outline of "Box" is "M 0 0 L 120 0 L 120 60 L 0 60 Z"

    Scenario: The outline is where the shape is
      Given a "rectangle" called "Box" at 100, 50
      Then the outline of "Box" is "M 100 50 L 220 50 L 220 110 L 100 110 Z"

    Scenario: The outline follows the shape when it moves
      Given a "rectangle" called "Box" at 0, 0
      When I move "Box" by 10, 20
      Then the outline of "Box" is "M 10 20 L 130 20 L 130 80 L 10 80 Z"

    Scenario: The outline stretches with the shape
      Given a "rectangle" called "Box" at 0, 0
      When I resize "Box" to 300 by 200
      Then the outline of "Box" is "M 0 0 L 300 0 L 300 200 L 0 200 Z"

    Scenario: A diamond touches the middle of each side
      Given a "diamond" called "Paid?" at 0, 0
      Then the outline of "Paid?" is "M 60 0 L 120 30 L 60 60 L 0 30 Z"

    Scenario: A block arrow's head keeps its length when it is stretched
      Given a "block-arrow" called "Next" at 0, 0
      Then the outline of "Next" is "M 0 18 L 84 18 L 84 0 L 120 30 L 84 60 L 84 42 L 0 42 Z"
      When I resize "Next" to 300 by 60
      Then the outline of "Next" is "M 0 18 L 264 18 L 264 0 L 300 30 L 264 60 L 264 42 L 0 42 Z"

    Scenario: An ellipse is four arcs, each half the box
      Given an "ellipse" called "Start" at 0, 0
      Then the outline of "Start" is "M 60 0 A 60 30 0 0 1 120 30 A 60 30 0 0 1 60 60 A 60 30 0 0 1 0 30 A 60 30 0 0 1 60 0 Z"

    Scenario: A line has no outline
      When I draw an "arrow" called "axis" from 0, 0 to 100, 0
      Then "axis" has no outline

  Rule: Parts given as a fixed distance keep their size when the shape is stretched

    Scenario: A rounded corner
      Given a "rounded-box" called "Card" at 0, 0 with "radius" 10
      Then the outline of "Card" is "M 10 0 L 110 0 A 10 10 0 0 1 120 10 L 120 50 A 10 10 0 0 1 110 60 L 10 60 A 10 10 0 0 1 0 50 L 0 10 A 10 10 0 0 1 10 0 Z"

    Scenario: The corner is still 10 after the box is made much bigger
      Given a "rounded-box" called "Card" at 0, 0 with "radius" 10
      When I resize "Card" to 300 by 200
      Then the outline of "Card" is "M 10 0 L 290 0 A 10 10 0 0 1 300 10 L 300 190 A 10 10 0 0 1 290 200 L 10 200 A 10 10 0 0 1 0 190 L 0 10 A 10 10 0 0 1 10 0 Z"

    Scenario: The corner's size comes from a property of the shape
      Given a "rounded-box" called "Card" at 0, 0 with "radius" 20
      Then the outline of "Card" starts at 20, 0
      And the outline of "Card" includes "A 20 20 0 0 1 120 20"

    Scenario: A rounded box that sets no radius has the kind's default, 10
      Given a "rounded-box" called "Card" at 0, 0
      Then the outline of "Card" starts at 10, 0

    Scenario: A cylinder is two pieces: the body and the front of the rim
      Given a "cylinder" called "Orders DB" at 0, 0
      Then the outline of "Orders DB" has 2 pieces

    Scenario: A cylinder's top is a shaded piece, so it reads as 3D
      Given a "cylinder" called "Orders DB" at 0, 0
      Then piece 2 of the outline of "Orders DB" is shaded
      And piece 1 of the outline of "Orders DB" is not shaded

    Scenario: A flat shape has no shaded piece
      Given a "rectangle" called "Box" at 0, 0
      Then piece 1 of the outline of "Box" is not shaded

    Scenario: A cylinder's rim stays 12 deep however tall the cylinder is
      Given a "cylinder" called "Orders DB" at 0, 0
      Then the outline of "Orders DB" starts at 0, 12
      And the outline of "Orders DB" includes "L 120 48"
      When I resize "Orders DB" to 120 by 300
      Then the outline of "Orders DB" starts at 0, 12
      And the outline of "Orders DB" includes "L 120 288"

    Scenario: A document's bottom edge is a curve
      Given a "document" called "Spec" at 0, 0
      Then the outline of "Spec" is "M 0 0 L 120 0 L 120 50 C 79.2 30 39.6 72 0 50 Z"

  Rule: A part can be sized by the shape's shorter side, so round things stay round

    Scenario: A circle is as big as fits, in the middle of its box
      Given a "circle" called "Dot" at 0, 0
      Then the outline of "Dot" is "M 60 0 A 30 30 0 0 1 90 30 A 30 30 0 0 1 60 60 A 30 30 0 0 1 30 30 A 30 30 0 0 1 60 0 Z"

    Scenario: It stays round when its box is stretched
      Given a "circle" called "Dot" at 0, 0
      When I resize "Dot" to 200 by 80
      Then the outline of "Dot" is "M 100 0 A 40 40 0 0 1 140 40 A 40 40 0 0 1 100 80 A 40 40 0 0 1 60 40 A 40 40 0 0 1 100 0 Z"

    Scenario: A pill's ends are half circles
      Given a "pill" called "Start" at 0, 0
      Then the outline of "Start" is "M 30 0 L 90 0 A 30 30 0 0 1 120 30 L 120 30 A 30 30 0 0 1 90 60 L 30 60 A 30 30 0 0 1 0 30 L 0 30 A 30 30 0 0 1 30 0 Z"

    Scenario: They stay half circles however long the pill is
      Given a "pill" called "Start" at 0, 0
      When I resize "Start" to 300 by 60
      Then the outline of "Start" includes "L 270 0 A 30 30 0 0 1 300 30"

    Scenario: A pill taller than it is wide is round at its top and bottom
      Given a "pill" called "Start" at 0, 0
      When I resize "Start" to 60 by 200
      Then the outline of "Start" includes "A 30 30 0 0 1 60 30 L 60 170 A 30 30 0 0 1 30 200"

  Rule: A slant, a fold and a tail keep their size however the shape is stretched

    Scenario: A parallelogram leans by 18
      Given a "parallelogram" called "Input" at 0, 0
      Then the outline of "Input" is "M 18 0 L 120 0 L 102 60 L 0 60 Z"
      When I resize "Input" to 300 by 200
      Then the outline of "Input" is "M 18 0 L 300 0 L 282 200 L 0 200 Z"

    Scenario: A callout's tail hangs 14 below its box
      Given a "callout" called "Note" at 0, 0
      Then the outline of "Note" includes "L 42 46 L 18 60 L 26.4 46"

  Rule: A line can be drawn on a shape without closing anything

    Scenario: A file's fold
      Given a "file" called "Config" at 0, 0
      When I resize "Config" to 80 by 96
      Then the outline of "Config" is "M 0 0 L 64 0 L 80 16 L 80 96 L 0 96 Z M 64 0 L 64 16 L 80 16"
      And the outline of "Config" has 2 pieces

    Scenario: A server's rules and lights
      Given a "server" called "Host" at 0, 0
      When I resize "Host" to 80 by 96
      Then the outline of "Host" has 6 pieces
      And the outline of "Host" includes "M 0 32 L 80 32 M 0 64 L 80 64 M 10 16 L 22 16"

    Scenario: A divider is one line and nothing else
      Given a "divider" called "Rule" at 0, 0
      When I resize "Rule" to 200 by 16
      Then the outline of "Rule" is "M 0 8 L 200 8"

    Scenario: A brace turns four times and closes nothing
      Given a "brace" called "Group" at 0, 0
      When I resize "Group" to 24 by 120
      Then the outline of "Group" is "M 24 0 A 12 8 0 0 0 12 8 L 12 52 A 12 8 0 0 1 0 60 A 12 8 0 0 1 12 68 L 12 112 A 12 8 0 0 0 24 120"

  Rule: Every plain shape can be drawn at any size

    Scenario Outline: <kind>
      Then the kind of shape "<kind>" has a sound outline
      And a "<kind>" stays inside its box at 120 by 60
      And a "<kind>" stays inside its box at 400 by 300
      And a "<kind>" stays inside its box at 40 by 40

      Examples:
        | kind        |
        | rectangle   |
        | rounded-box |
        | ellipse     |
        | diamond     |
        | hexagon     |
        | cylinder    |
        | document    |
        | frame       |
        | sticky      |
        | block-arrow |
        | text        |
        | image       |
        | circle             |
        | triangle           |
        | pill               |
        | parallelogram      |
        | trapezoid          |
        | predefined-process |
        | stored-data        |
        | display            |
        | off-page           |
        | multi-document     |
        | chevron            |
        | person             |
        | cloud              |
        | queue              |
        | server             |
        | browser            |
        | mobile             |
        | folder             |
        | file               |
        | callout            |
        | brace              |
        | milestone          |
        | divider            |
        | pentagon           |
        | octagon            |
        | star               |
        | cross              |
        | two-way-arrow      |

  Rule: An outline that cannot be drawn is refused

    Scenario: A sound outline
      When I check the outline "move 0,0; line 1,0; arc 1,1 radii 10,10 clockwise; curve 0,1 through 0.5,0.5 0.2,0.8; close"
      Then the outline is sound

    Scenario: It must start by saying where
      When I check the outline "line 0,0; line 1,0; close"
      Then the outline is refused because "an outline starts with a move"

    Scenario: A curve without its control points
      When I check the outline "move 0,0; curve 1,1"
      Then the outline is refused because "step 2 (curve) needs two control points"

    Scenario: An arc without its radii
      When I check the outline "move 0,0; arc 1,1 clockwise"
      Then the outline is refused because "step 2 (arc) needs two radii"

    Scenario: An arc that does not say which way it turns
      When I check the outline "move 0,0; arc 1,1 radii 10,10"
      Then the outline is refused because "step 2 (arc) must say whether it goes clockwise"

    Scenario: A straight line with control points
      When I check the outline "move 0,0; line 1,1 through 0.5,0.5 0.5,0.5"
      Then the outline is refused because "step 2 (line) takes no controls"
