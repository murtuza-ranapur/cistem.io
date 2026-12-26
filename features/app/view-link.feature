Feature: A view link shows one diagram and nothing else
  An assistant asks the connector for a view link, opens it in a browser and takes a picture, to see what it
  drew. So the page shows only the diagram, fitted to the window, and says when it is ready for the picture.

  Background:
    Given a view link "tok" to a free-form diagram with the shapes "Orders" and "Billing"

  Scenario: Only the diagram is on the page
    When I open the view link "tok"
    Then the page is ready for a picture
    And I see a shape labelled "Orders"
    And none of the app's own parts are shown
    And the canvas fills the window

  Scenario: The whole diagram is inside the window
    When I open the view link "tok"
    Then the page is ready for a picture
    And every shape is inside the window

  Scenario: The diagram is as big as the window allows, with a margin round it
    When I open the view link "tok"
    Then the page is ready for a picture
    And the diagram reaches to within 100 pixels of two facing edges of the window

  Scenario Outline: It fits a window of any size
    Given a window <width> by <height>
    When I open the view link "tok"
    Then the page is ready for a picture
    And every shape is inside the window

    Examples:
      | width | height |
      | 1600  | 1000   |
      | 800   | 600    |
      | 390   | 844    |

  Scenario Outline: It is shown light or dark, as the link asks
    When I open the view link "tok" asking for the <theme> theme
    Then the page is ready for a picture
    And the page is <theme>

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario: Nothing on it can be changed
    When I open the view link "tok"
    And the page is ready for a picture
    And I try to drag "Orders" by 80, 60
    Then the shape "Orders" is where it was on the page

  Scenario: A link that has ended says so
    When I open the view link "gone"
    Then the page says the view link has ended
    And the page is not ready for a picture
