Feature: What every shape on every canvas can do
  A canvas of any kind (free-form, class, system, sequence) is worked by the same screen, and what that
  screen does for a shape it does for every shape: select it, move it, resize it, delete it, copy it,
  group it, put it in a frame, rename it. A kind adds its own tools on top; it never takes one of these away.

  Each scenario runs once for every kind. A row can be tagged @todo for a kind that cannot do it yet:
  such rows are work that is left, and are not run with the rest (`bun run test:todo` runs them).
  There are none now.

  Scenario Outline: A click selects it and shows the canvas's resize handles
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I click the shape "Alpha" on the canvas
    Then "Alpha" has the canvas's resize handles round it

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: A drag moves it
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I drag the shape "Alpha" on the canvas by 40, 240
    Then "Alpha" is drawn somewhere else
    And one undo puts "Alpha" back

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |

  Scenario: In a sequence, where a drag would move a shape it changes the order
    A sequence keeps an order, not positions: its kind says so, and the screen's drag reorders.
    Given a sequence canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I drag the lifeline "Alpha" to the right of "Beta"
    Then the lifelines are saved in the order "Beta, Alpha"
    And one undo puts the lifelines back in the order "Alpha, Beta"

  Scenario Outline: A selection box takes it together with plain shapes, and Delete removes them all
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I draw a selection box round everything on the canvas
    And I press Delete
    Then the saved canvas has none of "Alpha, Beta, Note"
    And one undo brings back "Alpha, Beta, Note"

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: ⌘D makes another one
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I click the shape "Alpha" on the canvas
    And I press ⌘D
    Then the saved canvas has one more shape like "Alpha"

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: Copied and pasted, there is another one
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    And I note what is on the canvas
    When I click the shape "Alpha" on the canvas
    And I copy and paste
    Then the saved canvas has one more shape like "Alpha"
    And one undo takes the copy away

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: Two joined shapes are copied with the line between them
    Given a <kind> canvas where "Alpha" and "Beta" are joined by a line
    When I draw a selection box round everything on the canvas
    And I copy and paste
    Then the saved <kind> canvas has a second line, joining the copies

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |


  Scenario Outline: A line is drawn from its dot
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I click the shape "Alpha" on the canvas
    And I drag from the dot on the right of "Alpha" to the shape "Beta"
    Then the saved <kind> canvas has one more line of its own, from "Alpha" to "Beta"

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: On a phone, a finger beside the dot on its side draws the line
    Given I am on a phone
    And a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I tap the shape "Alpha" on the canvas
    And I drag my finger from beside the dot on the right of "Alpha" to the shape "Beta"
    Then the saved <kind> canvas has one more line of its own, from "Alpha" to "Beta"

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: A line of the kind's own is not left with a loose end
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I click the shape "Alpha" on the canvas
    And I drag from the dot on the right of "Alpha" to empty canvas
    Then the saved <kind> canvas has no more lines of its own than before

    Examples:
      | kind     |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: Its name is typed where its name is drawn
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I double-click the name of "Alpha" on the canvas
    Then the text box is on the name of "Alpha"
    When I type "Gamma" in the text box and press Enter
    Then the saved canvas has a shape called "Gamma" where "Alpha" was

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: Typing its name looks like the name: nothing pops up over it
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I double-click the name of "Alpha" on the canvas
    Then the text box has no edges of its own
    And the text box's letters are the drawn name's: the same typeface, size, weight and colour
    And the text box's letters sit where the drawn name's did
    And the drawn name is hidden while it is typed
    And all of the name is selected, so typing replaces it
    When I press Escape in the text box
    Then the name "Alpha" is drawn again

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: It looks the same zoomed in, and on a phone
    Given <where>
    And a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I double-click the name of "Alpha" on the canvas
    Then the text box has no edges of its own
    And the text box's letters are the drawn name's: the same typeface, size, weight and colour
    And the text box's letters sit where the drawn name's did

    Examples:
      | where           | kind     |
      | I am on a phone | freeform |
      | I am on a phone | class    |
      | I am on a phone | system   |
      | I am on a phone | sequence |

  Scenario Outline: The box is as wide as what is typed, and stays set from the same point
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I double-click the name of "Alpha" on the canvas
    And I type "A much longer name" in the text box
    Then the text box is as wide as its letters
    And the text box's middle is where the drawn name's was

    Examples:
      | kind     |
      | class    |
      | sequence |

  Scenario Outline: It can be grouped with a plain shape
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I click the shape "Alpha" on the canvas
    And I shift-click the shape "Note" on the canvas
    And I press ⌘G
    Then "Alpha" and "Note" are saved in one group
    And a click on "Note" selects "Alpha" with it

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: A frame holds it, and takes it along
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I add a frame from the palette beside the shapes
    And I drag the shape "Alpha" on the canvas into the frame
    And I drag the frame by 0, 160
    Then "Alpha" is saved inside the frame
    And "Alpha" is drawn somewhere else

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |

  Scenario Outline: A double-click renames it
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I double-click the shape "Alpha" on the canvas and type "Gamma"
    Then the saved canvas has a shape labelled "Gamma" and none labelled "Alpha"

    Examples:
      | kind     |
      | freeform |
      | class    |
      | system   |
      | sequence |

  Scenario Outline: The end of a plain arrow dropped on it attaches there
    Given a <kind> canvas with the shapes "Alpha" and "Beta" and the text "Note"
    When I add an arrow from the palette and drop its end on "Alpha"
    Then the arrow is saved ending at "Alpha"

    Examples:
      | kind     |
      | freeform |
      | system   |
      | sequence |

