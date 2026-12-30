Feature: A line ends on the outline of its shape
  A line attached to a shape is on a side of the shape's box. A rectangle fills its box, so that
  is on the rectangle. A triangle, a circle in a wide box or a callout does not: the side of the
  box is empty there. So where the line is drawn, its end is carried on, square to the side it is
  on, to where it first meets the outline.

  Positions are in canvas units. A shape here is 120 wide and 60 high until a scenario resizes it.

  Background:
    Given an empty canvas
    And the plain shapes

  Rule: An end that is already on the outline stays where it is

    Scenario Outline: The middle of each side of a <kind>
      Given a "<kind>" called "Shape" at 0, 0
      Then a line on the "left" of "Shape" ends at 0, 30
      And a line on the "right" of "Shape" ends at 120, 30
      And a line on the "top" of "Shape" ends at 60, 0
      And a line on the "bottom" of "Shape" ends at 60, 60

      Examples:
        | kind        |
        | rectangle   |
        | rounded-box |
        | ellipse     |
        | diamond     |
        | hexagon     |
        | pill        |

  Rule: An end on an empty side of the box is carried on to the outline

    Scenario: A triangle's sloping sides
      Given a "triangle" called "Up" at 0, 0
      When I resize "Up" to 96 by 80
      Then a line on the "left" of "Up" ends at 24, 40
      And a line on the "right" of "Up" ends at 72, 40
      And a line on the "top" of "Up" ends at 48, 0
      And a line on the "bottom" of "Up" ends at 48, 80

    Scenario: A parallelogram's leaning sides
      Given a "parallelogram" called "Input" at 0, 0
      Then a line on the "left" of "Input" ends at 9, 30
      And a line on the "right" of "Input" ends at 111, 30

    Scenario: A circle in a box wider than it
      Given a "circle" called "Dot" at 0, 0
      When I resize "Dot" to 200 by 80
      Then a line on the "left" of "Dot" ends at 60, 40
      And a line on the "right" of "Dot" ends at 140, 40
      And a line on the "top" of "Dot" ends at 100, 0

    Scenario: A callout is joined at its box, not at the level of its tail
      Given a "callout" called "Note" at 0, 0
      Then a line on the "bottom" of "Note" ends at 60, 46

    Scenario: A star is joined at the notch between its lower points
      Given a "star" called "Key" at 0, 0
      When I resize "Key" to 80 by 76
      Then a line on the "bottom" of "Key" ends at 40, 58.06

    Scenario: A document's wavy edge
      Given a "document" called "Spec" at 0, 0
      Then a line on the "bottom" of "Spec" ends within 0.5 of 60, 50.75

  Rule: It works anywhere along a side, and on a curve

    Scenario: A quarter of the way along the top of an ellipse
      Given an "ellipse" called "State" at 0, 0
      Then a line 0.25 of the way along the "top" of "State" ends within 0.5 of 30, 4.02

    Scenario: The corner of a diamond's box
      Given a "diamond" called "Choice" at 0, 0
      Then a line 0.25 of the way along the "top" of "Choice" ends at 30, 15

  Rule: The outline is where the shape is

    Scenario: A triangle somewhere else
      Given a "triangle" called "Up" at 200, 100
      When I resize "Up" to 96 by 80
      Then a line on the "left" of "Up" ends at 224, 140
