Feature: An assistant draws on a free-form canvas
  An assistant (through the connector) asks for shapes and lines in its own words: a type, a label, perhaps a
  place. Each request becomes the same edits the screen makes, so the same rules decide what is allowed, and a
  request that makes no sense is refused in a sentence and changes nothing.

  Background:
    Given a free-form canvas for an assistant

  Rule: It is told what it can draw

    Scenario: The types of shape, the line and the styles
      When the assistant asks what it can draw
      Then it is offered the shapes "rectangle, rounded-box, ellipse, circle, diamond, triangle, hexagon, cylinder, document, block-arrow, frame, text, image, pill, parallelogram, trapezoid, predefined-process, stored-data, display, off-page, multi-document, chevron, person, cloud, queue, server, browser, mobile, folder, file, callout, brace, milestone, divider, pentagon, octagon, star, cross, two-way-arrow"
      And it is told a "rectangle" is 120 wide and 60 high
      And it is told a "frame" holds other shapes
      And it is told the style "fillColor" takes a colour

  Rule: It adds shapes and the lines between them in one request

    Scenario: A shape with a label and a place
      When the assistant draws:
        """
        { "shapes": [ { "id": "orders", "type": "rectangle", "label": "Orders", "x": 100, "y": 50 } ] }
        """
      Then the canvas shows a "rectangle" called "Orders" at 100, 50
      And "orders" is 120 wide and 60 high on the canvas

    Scenario: Shapes and a line between them, by the ids it gave them
      When the assistant draws:
        """
        { "shapes": [ { "id": "orders", "type": "rectangle", "label": "Orders" }, { "id": "billing", "type": "cylinder", "label": "Billing" } ],
          "lines": [ { "from": "orders", "to": "billing", "label": "charges" } ] }
        """
      Then the canvas shows 2 shapes and 1 line
      And a line called "charges" runs from "orders" to "billing"

    Scenario: A shape given no id gets one, and the answer says which
      When the assistant draws:
        """
        { "shapes": [ { "type": "diamond", "label": "Paid?" } ] }
        """
      Then the answer names 1 new shape
      And the canvas shows a "diamond" called "Paid?"

    Scenario: A size and a style of its own
      When the assistant draws:
        """
        { "shapes": [ { "id": "big", "type": "rectangle", "width": 300, "height": 90, "style": { "fillColor": "blue", "bold": true } } ] }
        """
      Then "big" is 300 wide and 90 high on the canvas
      And "big" has the style "fillColor" set to "blue"

    Scenario: A shape put in a frame added by the same request
      When the assistant draws:
        """
        { "shapes": [ { "id": "prod", "type": "frame", "label": "Production", "x": 0, "y": 0, "width": 400, "height": 300 },
                      { "id": "api", "type": "rectangle", "label": "API", "x": 40, "y": 60, "inside": "prod" } ] }
        """
      Then the shape "api" is in the frame "prod"

    Scenario: A frame given no label is called a frame, as one added by hand is
      When the assistant draws:
        """
        { "shapes": [ { "id": "f", "type": "frame" } ] }
        """
      Then the canvas shows a "frame" called "Frame"

  Rule: A shape given no place gets a free one

    Scenario: New shapes go side by side, touching nothing
      When the assistant draws:
        """
        { "shapes": [ { "id": "a", "type": "rectangle" }, { "id": "b", "type": "rectangle" }, { "id": "c", "type": "rectangle" } ] }
        """
      Then no two shapes on the canvas touch
      And "a", "b" and "c" are in one row

    Scenario: They go under what is already there
      Given the assistant has drawn a "rectangle" "old" at 500, 500
      When the assistant draws:
        """
        { "shapes": [ { "id": "new", "type": "rectangle" } ] }
        """
      Then "new" is below "old"
      And no two shapes on the canvas touch

    Scenario: They keep clear of shapes the same request gives a place
      When the assistant draws:
        """
        { "shapes": [ { "id": "zone", "type": "frame", "x": 0, "y": 0, "width": 600, "height": 260 },
                      { "id": "api", "type": "rectangle", "x": 40, "y": 90 },
                      { "id": "loose", "type": "diamond" }, { "id": "also", "type": "text" } ] }
        """
      Then "loose" is below "zone"
      And "also" is below "zone"
      And "loose" and "also" do not touch

    Scenario: A row that is full starts another
      When the assistant draws 12 rectangles with no place
      Then no two shapes on the canvas touch
      And the shapes are in more than 1 row

  Rule: It changes what is there

    Background:
      Given the assistant has drawn a "rectangle" "orders" at 100, 50
      And the assistant has drawn a "rectangle" "billing" at 400, 50
      And the assistant has drawn a line "pays" from "orders" to "billing"

    Scenario: A label, a place and a size
      When the assistant changes:
        """
        { "shapes": [ { "id": "orders", "label": "Order service", "x": 120, "y": 200, "width": 200 } ] }
        """
      Then the canvas shows a "rectangle" called "Order service" at 120, 200
      And "orders" is 200 wide and 60 high on the canvas

    Scenario: Only what is given changes
      When the assistant changes:
        """
        { "shapes": [ { "id": "orders", "label": "Order service" } ] }
        """
      Then the canvas shows a "rectangle" called "Order service" at 100, 50

    Scenario: A line's label and style
      When the assistant changes:
        """
        { "shapes": [ { "id": "pays", "label": "charges", "style": { "lineDash": "dashed" } } ] }
        """
      Then a line called "charges" runs from "orders" to "billing"
      And "pays" has the style "lineDash" set to "dashed"

    Scenario: Into a frame and out again
      Given the assistant has drawn a "frame" "prod" at 0, 300
      When the assistant changes:
        """
        { "shapes": [ { "id": "orders", "inside": "prod" } ] }
        """
      Then the shape "orders" is in the frame "prod"
      When the assistant changes:
        """
        { "shapes": [ { "id": "orders", "inside": null } ] }
        """
      Then the shape "orders" is in no frame

  Rule: It removes shapes and lines

    Scenario: A line that ended on a removed shape stays, with that end left where it was
      Given the assistant has drawn a "rectangle" "orders" at 100, 50
      And the assistant has drawn a "rectangle" "billing" at 400, 50
      And the assistant has drawn a line "pays" from "orders" to "billing"
      When the assistant removes "billing"
      Then the canvas shows 1 shape and 1 line
      And the line "pays" starts on "orders" and ends on no shape

    Scenario: A line is removed like a shape
      Given the assistant has drawn a "rectangle" "orders" at 100, 50
      And the assistant has drawn a "rectangle" "billing" at 400, 50
      And the assistant has drawn a line "pays" from "orders" to "billing"
      When the assistant removes "pays"
      Then the canvas shows 2 shapes and 0 lines

    Scenario: What is inside a removed frame stays, unless it is told to go too
      Given the assistant has drawn a "frame" "prod" at 0, 0
      And the assistant has drawn a "rectangle" "api" at 40, 60 inside "prod"
      When the assistant removes "prod"
      Then the canvas shows 1 shape and 0 lines
      And the shape "api" is in no frame

    Scenario: A frame removed with what is inside it
      Given the assistant has drawn a "frame" "prod" at 0, 0
      And the assistant has drawn a "rectangle" "api" at 40, 60 inside "prod"
      When the assistant removes "prod" with what is inside it
      Then the canvas shows 0 shapes and 0 lines

  Rule: A request that makes no sense is refused, and nothing changes

    Background:
      Given the assistant has drawn a "rectangle" "orders" at 100, 50

    Scenario Outline: <what>
      When the assistant <asks>:
        """
        <request>
        """
      Then it is refused because "<why>"
      And the canvas shows 1 shape and 0 lines

      Examples:
        | what                              | asks    | request                                                                    | why                                    |
        | A type of shape that is not one   | draws   | { "shapes": [ { "type": "blob" } ] }                                    | "blob" is not a type of shape here  |
        | A line asked for as a shape       | draws   | { "shapes": [ { "type": "arrow" } ] }                                      | "arrow" is not a type of shape here    |
        | An id that is taken               | draws   | { "shapes": [ { "id": "orders", "type": "rectangle" } ] }                  | already a shape with the id "orders"   |
        | An id that cannot be one          | draws   | { "shapes": [ { "id": "or ders", "type": "rectangle" } ] }                 | cannot be an id                        |
        | A line to a shape that is missing | draws   | { "lines": [ { "from": "orders", "to": "nowhere" } ] }                     | nowhere                                |
        | A side that is not one            | draws   | { "lines": [ { "from": "orders", "to": "orders", "fromSide": "middle" } ] } | is not a side                          |
        | A style value that is not one     | draws   | { "shapes": [ { "type": "rectangle", "style": { "fillColor": 7 } } ] }     | fillColor                              |
        | One bad shape among good ones     | draws   | { "shapes": [ { "type": "rectangle" }, { "type": "blob" } ] }           | "blob" is not a type of shape here  |
        | A change to a shape that is missing | changes | { "shapes": [ { "id": "ghost", "label": "x" } ] }                        | no shape with the id "ghost"           |
        | A frame that is missing           | changes | { "shapes": [ { "id": "orders", "inside": "ghost" } ] }                    | ghost                                  |

    Scenario: A line has no place of its own
      Given the assistant has drawn a "rectangle" "billing" at 400, 50
      And the assistant has drawn a line "pays" from "orders" to "billing"
      When the assistant changes:
        """
        { "shapes": [ { "id": "pays", "x": 10 } ] }
        """
      Then it is refused because "is a line"

  Rule: The same tools work on every kind of canvas

    Scenario Outline: On a <kind> diagram it is offered what that kind's palette offers
      Given a <kind> canvas for an assistant, with its own parts
      When the assistant asks what it can draw
      Then it is offered the shapes "frame, text"
      And it is offered the lines "<lines>"

      Examples:
        | kind     | lines    |
        | system   | arrow    |
        | sequence | arrow    |
        | class    | relation |

    Scenario Outline: A frame and text are drawn on a <kind> diagram, and its own parts are as they were
      Given a <kind> canvas for an assistant, with its own parts
      When the assistant draws:
        """
        { "shapes": [ { "id": "zone", "type": "frame", "label": "Zone", "x": -400, "y": -400, "width": 200, "height": 120 },
                      { "id": "why", "type": "text", "label": "Why it is so" } ] }
        """
      Then the canvas shows a "frame" called "Zone" at -400, -400
      And the canvas shows a "text" called "Why it is so"
      And the <kind> diagram's own parts are as they were

      Examples:
        | kind     |
        | system   |
        | sequence |
        | class    |

    Scenario Outline: One of a <kind> diagram's own parts is styled and labelled here
      Given a <kind> canvas for an assistant, with its own parts
      When the assistant styles its part "<part>" with "fillColor" "blue"
      Then "<part>" has the style "fillColor" set to "blue"

      Examples:
        | kind     | part  |
        | system   | n1    |
        | class    | Order |

    Scenario Outline: A <kind> diagram's own parts are added with its own tools
      Given a <kind> canvas for an assistant, with its own parts
      When the assistant draws:
        """
        { "shapes": [ { "type": "<type>" } ] }
        """
      Then it is refused because "diagram's own parts"

      Examples:
        | kind     | type        |
        | system   | service     |
        | sequence | participant |
        | class    | class-box   |

    Scenario: A line out of a class is a relation, as on the screen
      Given a class canvas for an assistant, with its own parts
      When the assistant draws a line from its part "Order" to its part "Item"
      Then the new line is a "relation"

    Scenario: A component removed from a system takes its connections with it, as on the screen
      Given a system canvas for an assistant, with its own parts
      When the assistant removes its part "n2"
      Then the canvas shows 1 shape and 0 lines

  Rule: The server stores what the tools leave

    Scenario: A canvas goes to the server's store and comes back the same
      Given the assistant has drawn a "rectangle" "orders" at 100, 50
      When the canvas is stored and a tool is run on what was stored
      Then the canvas shows a "rectangle" called "orders" at 100, 50

    Scenario: Sticky notes beside the shapes are kept
      Given a stored free-form model with a sticky note beside its shapes
      When a drawing tool is run on it through the server's code
      Then the stored model still has its sticky note
