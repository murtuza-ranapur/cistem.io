Feature: Kinds of canvas
  A canvas names its kind (free-form, system, sequence, class) as a shape names its kind of shape.
  A kind of canvas says which shapes it accepts, grouped for its palette, and may lay an overlay
  on a shape: Postgres on a system canvas has a capacity; on a free-form canvas it does not.
  The shape itself is never changed for a kind's sake. Free-form is the kind that adds nothing.

  Background:
    Given the plain shapes
    And a kind of shape "postgres" with the properties "tables: text"

  Rule: A canvas accepts only what its kind lists

    Scenario: A listed shape can be added
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And an empty "system" canvas
      When I add a "postgres" called "Orders DB" at 0, 0
      Then there are 1 shapes on the canvas

    Scenario: A shape the kind does not list is refused
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And an empty "system" canvas
      When I try to add a "diamond" called "Paid?" at 0, 0
      Then the edit is refused because "\"diamond\" is not a kind of shape"

    Scenario: The palette's headings come from the kind
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      Then "postgres" is listed under "Data"
      And "sticky" is listed under "Notes"
      And "diamond" is not listed

    Scenario: A hidden heading is accepted but not offered
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And the "Notes" of "system" are hidden
      And an empty "system" canvas
      When I add a "sticky" called "Remember" at 0, 0
      Then there are 1 shapes on the canvas
      And the palette of "system" offers "Data: postgres"

  Rule: An overlay adds properties and changes defaults, and leaves the shape itself alone

    Scenario: A property the kind adds can be set on its canvases only
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And on a "system" canvas "postgres" also has "maxQps: number"
      And an empty "system" canvas
      And a "postgres" called "Orders DB" at 0, 0
      When I set the "maxQps" of "Orders DB" to 5000
      Then the "maxQps" of "Orders DB" is 5000
      And the kind of shape "postgres" still has the properties "tables"

    Scenario: The same shape on a free-form canvas has no such property
      Given a kind of canvas "plain" that lists "Shapes: postgres" and "Notes: sticky"
      And an empty "plain" canvas
      And a "postgres" called "Orders DB" at 0, 0
      When I try to set the "maxQps" of "Orders DB" to 5000
      Then the edit is refused because "a postgres has no property called \"maxQps\""

    Scenario: A different default on this kind of canvas
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And on a "system" canvas the "tables" of "postgres" starts as "orders"
      Then on a "system" canvas the "tables" of a new "postgres" is "orders"
      And the kind of shape "postgres" still has no default for "tables"

    Scenario: How it looks and what it allows can differ
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And on a "system" canvas "postgres" can contain other shapes
      And an empty "system" canvas
      And a "postgres" called "Cluster" at 0, 0, 400 wide and 300 high
      When I add a "sticky" called "Note" at 20, 20 inside "Cluster"
      Then "Note" is inside "Cluster"

  Rule: An overlay cannot take a property away or change its type; if more is needed it is a new shape

    Scenario: Replacing a property the shape has
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      When on a "system" canvas "postgres" also has "tables: number"
      Then the kind is refused because "the system kind cannot replace \"tables\" of \"postgres\": an overlay only adds properties"

    Scenario: Changing a property the shape does not have
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      When on a "system" canvas the "replicas" of "postgres" starts as "3"
      Then the kind is refused because "the system kind changes \"replicas\" of \"postgres\", which has no such property"

    Scenario: An overlay for a shape the kind does not list
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      When on a "system" canvas "diamond" also has "sides: number"
      Then the kind is refused because "the system kind has an adapter for \"diamond\", which it does not list"

    Scenario: Listing a shape that does not exist
      Given a kind of canvas "system" that lists "Data: postgres, kafka" and "Notes: sticky"
      Then the kind is refused because "the system kind lists \"kafka\", which is not a kind of shape"

  Rule: A listed shape takes part in the kind, or is decoration on it

    Scenario: With behaviour it takes part; without, it is decoration
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And on a "system" canvas "postgres" carries load as a "store"
      Then "postgres" takes part in "system"
      And "sticky" is decoration in "system"

  Rule: A kind says which line is drawn out of a shape; without that, the first line it offers

    Scenario: The first line the kind offers
      Given a kind of canvas "system" that lists "Data: postgres" and "Lines: arrow"
      Then on a "system" canvas a line drawn out of "postgres" is an "arrow"

    Scenario: The line its overlay names
      Given a kind of shape "call" that is a line
      And a kind of canvas "system" that lists "Data: postgres, sticky" and "Lines: arrow, call"
      And on a "system" canvas "postgres" is joined with "call"
      Then on a "system" canvas a line drawn out of "postgres" is a "call"
      And on a "system" canvas a line drawn out of "sticky" is an "arrow"

    Scenario: Joined with something the kind does not list
      Given a kind of canvas "system" that lists "Data: postgres" and "Lines: arrow"
      And on a "system" canvas "postgres" is joined with "call"
      Then the kind is refused because "the system kind joins \"postgres\" with \"call\", which is not a line it lists"

    Scenario: Joined with a shape that is not a line
      Given a kind of canvas "system" that lists "Data: postgres" and "Notes: sticky"
      And on a "system" canvas "postgres" is joined with "sticky"
      Then the kind is refused because "the system kind joins \"postgres\" with \"sticky\", which is not a line it lists"

  Rule: Free-form is the kind that adds nothing

    Scenario: Its palette, in order
      Then the palette of the "freeform" kind offers "Shapes: rectangle, rounded-box, ellipse, circle, diamond, triangle, hexagon, cylinder, document, block-arrow, frame, text, arrow, image; Flowchart: pill, parallelogram, trapezoid, predefined-process, stored-data, display, off-page, multi-document, chevron; People and things: person, cloud, queue, server, browser, mobile, folder, file; Marks: callout, brace, milestone, divider; More shapes: pentagon, octagon, star, cross, two-way-arrow"

    Scenario: Every shape it offers says what it is
      Then every shape the "freeform" kind offers has a line about it

    Scenario: It lists every plain shape and changes none
      Then the "freeform" kind lists every plain shape
      And the "freeform" kind has no adapters

  Rule: A shape can carry notes, and a line a label at each end

    Scenario: They are saved and opened like the rest
      Given an empty canvas
      And a "rectangle" called "Order" at 0, 0
      And a "rectangle" called "Line" at 300, 0
      And there is an "arrow" called "has" from "Order" to "Line"
      And I write the notes "placed by a **customer**" on "Order"
      And I write "1" at the start of "has" and "0..*" at its end
      When I save the canvas
      And I open what I saved
      Then the canvas is exactly as it was when I saved it
      And "Order" has the notes "placed by a **customer**"
      And "has" reads "1" at its start and "0..*" at its end

    Scenario: Empty notes are no notes
      Given an empty canvas
      And a "rectangle" called "Order" at 0, 0
      And I write the notes "placed by a customer" on "Order"
      When I write the notes "" on "Order"
      Then "Order" has no notes

    Scenario: Writing them can be undone
      Given an empty canvas
      And a "rectangle" called "Order" at 0, 0
      And I write the notes "placed by a customer" on "Order"
      When I undo
      Then "Order" has no notes

    Scenario: Only a line has ends to label
      Given an empty canvas
      And a "rectangle" called "Order" at 0, 0
      When I try to label the start of "Order" "1"
      Then the edit is refused because "\"Order\" is not a line"
