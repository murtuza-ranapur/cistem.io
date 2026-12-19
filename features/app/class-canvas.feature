Feature: Class shapes on the canvas
  A class diagram is a canvas of the class kind, drawn by the same screen as a free-form one with
  the class kind's shapes: a class is drawn with its name, fields and methods, and a relation with UML's
  ends and the numbers at them.

  Background:
    Given I start a class diagram
    When I open this file:
      """
      { "version": 4, "kind": "class", "meta": { "title": "Orders" }, "layout": {},
        "model": { "formatVersion": 4, "kind": "class", "id": "c", "style": { "route": "elbow" }, "shapes": [
          { "id": "Order", "definition": "class-box", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "label": "Order",
            "properties": { "kind": "class", "stereo": "aggregate root",
              "fields": [ { "vis": "-", "name": "id", "type": "UUID" }, { "vis": "-", "name": "status", "type": "Status" } ],
              "methods": [ { "vis": "+", "name": "submit", "type": "void", "params": "" } ] } },
          { "id": "Line", "definition": "class-box", "location": { "x": 0, "y": 300 }, "size": { "width": 0, "height": 0 }, "label": "OrderLine",
            "properties": { "kind": "record", "fields": [ { "vis": "", "name": "sku", "type": "String" } ], "methods": [] } },
          { "id": "Base", "definition": "class-box", "location": { "x": 400, "y": 0 }, "size": { "width": 0, "height": 0 }, "label": "Base",
            "properties": { "kind": "abstract", "fields": [], "methods": [] } },
          { "id": "has", "definition": "relation", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [],
            "start": { "shape": "Order" }, "end": { "shape": "Line" }, "startLabel": "1", "endLabel": "1..*", "label": "lines",
            "properties": { "type": "composition" }, "style": { "startMarker": "filled-diamond", "endMarker": "none" } },
          { "id": "is", "definition": "relation", "location": { "x": 0, "y": 0 }, "size": { "width": 0, "height": 0 }, "bends": [],
            "start": { "shape": "Order" }, "end": { "shape": "Base" }, "properties": { "type": "inherit" }, "style": { "endMarker": "triangle" } } ] } }
      """

  Scenario: A class shows its name, its stereotype, its fields and its methods
    Then the class "Order" reads "«aggregate root» | Order | - id: UUID | - status: Status | + submit(): void"

  Scenario: The name is written once, by the class itself
    Then the name "Order" is written 1 time on the canvas

  Scenario: A class is as big as what it holds
    Then the class "Order" is taller than the class "Base"
    And every line of the class "Order" is inside its box

  Scenario: A relation carries a number at each end
    Then the line "has" reads "1" at its start and "1..*" at its end
    And the number at the start of "has" is beside "Order" and the number at its end beside "OrderLine"

  Scenario: The palette offers five kinds of class, then what a class canvas lists
    Then the palette offers the classes "class, interface, enum, record, abstract"
    And the palette offers "relation, frame, text"

  Scenario: A class is selected, moved and undone like any shape
    Given I select "Base"
    And the view has come to rest
    When I drag "Base" by 160, 96
    Then "Base" has moved right and down
    When I undo
    Then "Base" is back where it was
