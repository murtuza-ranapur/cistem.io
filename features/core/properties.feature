Feature: Properties
  A kind of shape says which properties it has and what type each one is: that is its schema.
  Each shape holds only the values it has set itself; everything else comes from the kind's
  defaults. A property's type (text, number, yes-no, markdown, json) decides what it accepts,
  and later which editor it gets. "Set property" is one edit for every property of every kind.

  Background:
    Given an empty canvas
    And the plain shapes
    And the kind of shape "Kafka topic" with these properties:
      | name       | type     | default |
      | partitions | number   | 6       |
      | topic      | text     |         |
      | compacted  | yes-no   | no      |
      | schema     | json     |         |
      | about      | markdown |         |
    And a "Kafka topic" called "orders" at 0, 0

  Rule: A shape has its kind's defaults until it sets a value of its own

    Scenario: A new shape shows the defaults
      Then the "partitions" of "orders" is 6
      And the "compacted" of "orders" is no
      And the "topic" of "orders" is not set

    Scenario: A new shape stores nothing for a property it has not set
      Then "orders" keeps no value of its own for "partitions"

    Scenario: Set a number
      When I set the "partitions" of "orders" to 12
      Then the "partitions" of "orders" is 12

    Scenario: Set text
      When I set the "topic" of "orders" to "order.placed"
      Then the "topic" of "orders" is "order.placed"

    Scenario: Set a yes-or-no
      When I set the "compacted" of "orders" to yes
      Then the "compacted" of "orders" is yes

    Scenario: Set JSON, kept as the text that was typed
      When I set the "schema" of "orders" to '{ "type": "record", "name": "Order" }'
      Then the "schema" of "orders" is '{ "type": "record", "name": "Order" }'

    Scenario: Clearing a value brings the default back
      Given I set the "partitions" of "orders" to 12
      When I clear the "partitions" of "orders"
      Then the "partitions" of "orders" is 6
      And "orders" keeps no value of its own for "partitions"

    Scenario: Setting one shape's value leaves another shape of the same kind alone
      Given a "Kafka topic" called "payments" at 200, 0
      When I set the "partitions" of "orders" to 12
      Then the "partitions" of "payments" is 6

    Scenario: Undo a change to a property
      When I set the "partitions" of "orders" to 12
      And I undo
      Then the "partitions" of "orders" is 6

  Rule: A value must fit its property's type

    Scenario: Text where a number belongs
      When I try to set the "partitions" of "orders" to "lots"
      Then the edit is refused because '"partitions" of "orders" must be a number'
      And the "partitions" of "orders" is 6

    Scenario: A number where text belongs
      When I try to set the "topic" of "orders" to 7
      Then the edit is refused because '"topic" of "orders" must be text'

    Scenario: JSON that does not parse
      When I try to set the "schema" of "orders" to '{ "type": '
      Then the edit is refused because '"schema" of "orders" must be valid JSON'

    Scenario: A property the kind does not have
      When I try to set the "colour" of "orders" to "red"
      Then the edit is refused because 'a kafka topic has no property called "colour"'

    Scenario: A plain shape has no properties to set
      Given a "rectangle" called "Box" at 0, 200
      When I try to set the "partitions" of "Box" to 3
      Then the edit is refused because 'a rectangle has no property called "partitions"'

  Rule: A property can be a group of parts, and a list of them

    Background:
      Given the kind of shape "Service" with these properties:
        | name      | type   | default |
        | instances | number | 2       |
      And a "Service" also has a list of "endpoints", each with:
        | name     | type |
        | method   | text |
        | path     | text |
        | response | json |
      And a "Service" also has "owner", with these parts:
        | name  | type |
        | team  | text |
        | pager | text |
      And a "Service" called "payments-api" at 0, 200

    Scenario: A list of endpoints
      When I set the "endpoints" of "payments-api" to:
        """
        [ { "method": "POST", "path": "/pay", "response": "{ \"id\": \"pay_1\" }" },
          { "method": "GET",  "path": "/pay/{id}" } ]
        """
      Then the "endpoints" of "payments-api" is:
        """
        [ { "method": "POST", "path": "/pay", "response": "{ \"id\": \"pay_1\" }" },
          { "method": "GET",  "path": "/pay/{id}" } ]
        """

    Scenario: One group of parts
      When I set the "owner" of "payments-api" to:
        """
        { "team": "payments", "pager": "#pay-oncall" }
        """
      Then the "owner" of "payments-api" is:
        """
        { "team": "payments", "pager": "#pay-oncall" }
        """

    Scenario: A list must be a list
      When I try to set the "endpoints" of "payments-api" to:
        """
        { "method": "POST", "path": "/pay" }
        """
      Then the edit is refused because '"endpoints" of "payments-api" must be a list'

    Scenario: A part of the wrong type says exactly where
      When I try to set the "endpoints" of "payments-api" to:
        """
        [ { "method": "POST", "path": "/pay" }, { "method": "GET", "path": 42 } ]
        """
      Then the edit is refused because '"path" in item 2 of "endpoints" of "payments-api" must be text'

    Scenario: A part the group does not have
      When I try to set the "endpoints" of "payments-api" to:
        """
        [ { "method": "POST", "verb": "create" } ]
        """
      Then the edit is refused because 'item 1 of "endpoints" of "payments-api" has no part called "verb"'

    Scenario: A group must have named parts
      When I try to set the "owner" of "payments-api" to "payments"
      Then the edit is refused because '"owner" of "payments-api" must have named parts'

  Rule: An outline can read a property, including its default

    Scenario: The rounded box's corner is its "radius" property
      Given a "rounded-box" called "Card" at 0, 200
      Then the "radius" of "Card" is 10
      And the outline of "Card" starts at 10, 200
      When I set the "radius" of "Card" to 24
      Then the outline of "Card" starts at 24, 200

    Scenario: A sticky note's words are a Markdown property
      Given a "sticky" called "Note" at 0, 200
      When I set the "text" of "Note" to "## Watch the **SMS** sender"
      Then the "text" of "Note" is "## Watch the **SMS** sender"

  Rule: A schema that cannot work is refused

    Scenario: The plain shapes' schemas are sound
      Then the kind of shape "rounded-box" has a sound schema
      And the kind of shape "sticky" has a sound schema
      And the kind of shape "Kafka topic" has a sound schema

    Scenario: A type nobody provides
      Given the kind of shape "Queue" with these properties:
        | name   | type | default |
        | schema | avro |         |
      Then the schema of "Queue" is refused because 'property "schema" has the type "avro", which is not a known type'

    Scenario: The same name twice
      Given the kind of shape "Queue" with these properties:
        | name | type   | default |
        | size | number |         |
        | size | text   |         |
      Then the schema of "Queue" is refused because 'property "size" is defined twice'

    Scenario: A default that does not fit its own type
      Given the kind of shape "Queue" with these properties:
        | name | type   | default |
        | size | number | big     |
      Then the schema of "Queue" is refused because 'the default of property "size" must be a number'
