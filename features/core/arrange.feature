Feature: A kind of canvas can say where its shapes are drawn
  Most shapes are drawn where they are stored. A sequence stores the order of its steps and nothing
  about where they are: where a lifeline, a message, a note or a block is drawn is worked out from
  the order, every time, and never saved.

  Background:
    Given this sequence as a canvas:
      """
      participant web, api, db

      web -> api: POST /orders
      alt in stock
        api -> db: insert
        db --> api: ok
      else sold out
        api -> api: release hold
      end
      note over api, db: one transaction
      api --> web: 201
      """

  Rule: Lifelines stand in a row, in the order they are listed

    Scenario: Each head is at the top, left to right
      Then the heads are drawn left to right as "web, api, db"
      And every head is drawn at the same height

    Scenario: Moving a lifeline in the list moves its column
      When the lifeline "db" is listed first
      Then the heads are drawn left to right as "db, web, api"

  Rule: Steps run down the page in the order they are listed

    Scenario: Each step is below the one before it
      Then the steps are drawn top to bottom as "POST /orders, insert, ok, release hold, one transaction, 201"

    Scenario: A message is a level line from one lifeline to the other
      Then the message "insert" is drawn level, from the lifeline of "api" to the lifeline of "db"

    Scenario: A reply runs the other way
      Then the message "ok" is drawn level, from the lifeline of "db" to the lifeline of "api"

    Scenario: A message to itself goes out, down and back to the same lifeline
      Then the message "release hold" leaves and comes back to the lifeline of "api"

  Rule: A block is drawn round what it holds, and a branch is the part of it below its else

    Scenario: The block covers its messages
      Then the block "in stock" is drawn round the messages "insert, ok, release hold"

    Scenario: The branch starts below the messages before its else
      Then the branch "sold out" is drawn inside the block "in stock"
      And the branch "sold out" is drawn round the message "release hold" and not "insert"

    Scenario: A note sits over the lifelines it names
      Then the note "one transaction" is drawn across the lifelines of "api" and "db"

  Rule: What is worked out is never stored, and a kind that arranges nothing leaves shapes where they are

    Scenario: Stored places are untouched
      Then every shape of the sequence is still stored at 0, 0

    Scenario: A sticky note on a sequence is drawn where it was put
      When I add a "sticky" called "Remember" at 500, 40
      Then the kind does not place "Remember"

    Scenario: Free-form places nothing
      Then the "freeform" kind does not arrange its shapes
