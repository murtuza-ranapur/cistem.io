Feature: Pictures
  An image is a shape like any other: its picture is a property of the "image" type, and a renderer
  draws it inside the outline. Only PNG, JPEG, WebP and GIF pictures are kept: no SVG, which can carry
  script. A picture's caption is its label, below it unless its style says otherwise.

  Background:
    Given an empty canvas
    And the plain shapes
    And an "image" called "Logo" at 0, 0

  Scenario: An image holds a picture
    When I set the "src" of "Logo" to "data:image/png;base64,iVBORw0KGgo="
    Then the "src" of "Logo" is "data:image/png;base64,iVBORw0KGgo="

  Scenario: An SVG picture is refused
    When I try to set the "src" of "Logo" to "data:image/svg+xml;base64,PHN2Zz4="
    Then the edit is refused because '"src" of "Logo" must be a PNG, JPEG, WebP or GIF picture'

  Scenario: Something that isn't a picture is refused
    When I try to set the "src" of "Logo" to "javascript:alert(1)"
    Then the edit is refused because '"src" of "Logo" must be a PNG, JPEG, WebP or GIF picture'

  Scenario: A caption sits below the picture
    Then the "labelPosition" of "Logo" is drawn "below", from its kind

  Scenario: An image has no border or fill
    When I try to set the style of "Logo" to "fillColor: blue"
    Then the edit is refused because '"Logo" has no style "fillColor"'
