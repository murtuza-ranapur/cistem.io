Feature: Properties offered as fields
  A property's definition also says how it is offered for editing: its label, the values it can
  take, its limits. Wherever a shape's properties are shown, the fields come from that, so a kind
  of shape gets its fields on every canvas by saying them once. Nothing knows a property by name.

  Background:
    Given the plain shapes
    And the kind of shape "Cluster" with these fields:
      | name     | type   | label        | options        | min | max |
      | nodes    | number | Nodes        |                | 1   |     |
      | managed  | yes-no | Managed      |                |     |     |
      | tier     | text   | Tier         | Basic, Premium |     |     |
      | share    | number | Read share   |                | 0   | 1   |
      | internal | text   |              |                |     |     |

  Rule: Every property with a label is a field

    Scenario: The fields, in the order they are defined, a tick box after the rest
      Then the fields of a "Cluster" are "Nodes, Tier, Read share, Managed"

    Scenario: A property without a label is not a field
      Then "internal" is not a field of a "Cluster"

    Scenario: Each field is what its type makes it
      Then the field "Nodes" of a "Cluster" is a number from 1
      And the field "Read share" of a "Cluster" is a number from 0 to 1
      And the field "Tier" of a "Cluster" is a choice of "Basic, Premium"
      And the field "Managed" of a "Cluster" is a tick box

    Scenario: Some can be left out
      Then the fields of a "Cluster" other than "nodes, share" are "Tier, Managed"

  Rule: How a property is offered must fit its type

    Scenario: A sound schema
      Then the kind of shape "Cluster" has a sound schema

    Scenario: Options on a number
      Given the kind of shape "Odd" with these fields:
        | name  | type   | label | options | min | max |
        | count | number | Count | a, b    |     |     |
      Then the schema of "Odd" is refused because 'property "count" has options but is not one piece of text'

    Scenario: Limits on text
      Given the kind of shape "Odd" with these fields:
        | name | type | label | options | min | max |
        | tier | text | Tier  |         | 1   |     |
      Then the schema of "Odd" is refused because 'property "tier" has limits but is not a number'

    Scenario: A least value above the most
      Given the kind of shape "Odd" with these fields:
        | name  | type   | label | options | min | max |
        | share | number | Share |         | 2   | 1   |
      Then the schema of "Odd" is refused because 'property "share" has a least value above its most'

    Scenario: Names for options a property does not have
      Given the kind of shape "Odd" with these fields:
        | name | type | label | options | min | max |
        | tier | text | Tier  |         |     |     |
      And the options of "tier" of "Odd" are named
      Then the schema of "Odd" is refused because 'property "tier" names options it does not have'

  Rule: A system component's fields are its type's, said once

    Scenario Outline: The fields of a <type>
      Then on a system canvas the fields of a "<type>" are "<fields>"

      Examples:
        | type    | fields                                                                       |
        | service | Type, Instances, Rps per instance, Latency (ms), Description                 |
        | db      | Max qps per node, Read replicas, Read share (0–1), Latency (ms), Description |
        | sqs     | Max msg/s, Retention (hours), Latency (ms), Description, FIFO                |
        | entry   | Peak rps, Description                                                        |

    Scenario: A quantity is never below zero
      Then on a system canvas the field "Instances" of a "service" is a number from 0

    Scenario: An environment's fields
      Then on a system canvas the fields of a "environment" are "Kind, Provider, Owner, Note"
      And on a system canvas the choice "Kind" of a "environment" is shown as "Cloud, Account, VPC, Region, Data centre, Team"

    Scenario: A call's field
      Then on a system canvas the fields of a "call" are "Calls per incoming request"

    Scenario: A plain shape on a system canvas has none
      Then on a system canvas the fields of a "rectangle" are ""
