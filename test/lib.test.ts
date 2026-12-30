/** The small shared helpers: setting from an edge, wrapping pieces into lines, remembering results, where a ray meets a run. */
import assert from 'node:assert/strict';
import { pointSetFrom, startWhenSetFrom } from '../src/lib/edges';
import { distanceToRun } from '../src/lib/rays';
import { oncePerObject, rememberedByName, rememberedPerObject } from '../src/lib/remember';
import { atMostLines, wrapPieces, wrapWords } from '../src/lib/wrap';
import { markdownLines } from '../src/capabilities/markdown';

// ---- setting from an edge ----
{
  // something 40 long set from the point 100
  assert.equal(startWhenSetFrom('left', 100, 40), 100);
  assert.equal(startWhenSetFrom('center', 100, 40), 80);
  assert.equal(startWhenSetFrom('right', 100, 40), 60);
  // a block of lines 30 high that grows down, both ways, or up from 100
  assert.equal(startWhenSetFrom('down', 100, 30), 100);
  assert.equal(startWhenSetFrom('both', 100, 30), 85);
  assert.equal(startWhenSetFrom('up', 100, 30), 70);
  // and back again: the point a thing is set from
  for (const edge of ['left', 'center', 'right', 'down', 'both', 'up'] as const) {
    assert.equal(pointSetFrom(edge, startWhenSetFrom(edge, 100, 40), 40), 100);
  }
  console.log('lib: setting from an edge');
}

// ---- wrapping ----
{
  // words one letter wide per character, in lines 10 wide
  const wrap = (text: string, startAt = 0) => wrapPieces(text.split(/(\s+)/).filter(Boolean).map(piece => (piece.trim() ? piece : ' ')), {
    room: 10, startAt,
    widthOf: piece => piece.length,
    isSpace: piece => piece === ' ',
    cutToFit: (piece, room) => (room >= 1 && piece.length > room ? { head: piece.slice(0, room), tail: piece.slice(room) } : piece.length > 1 && room < 1 ? { head: piece.slice(0, 1), tail: piece.slice(1) } : null),
  }).map(line => line.join(''));

  assert.deepEqual(wrap('one two three four'), ['one two ', 'three four']);
  assert.deepEqual(wrap('a'), ['a']);
  assert.deepEqual(wrap(''), []);
  // a space is never the first thing on a line
  assert.deepEqual(wrap('   lead'), ['lead']);
  // a word wider than a whole line is cut
  assert.deepEqual(wrap('abcdefghijklmnopqrstuvwxyz'), ['abcdefghij', 'klmnopqrst', 'uvwxyz']);
  // every line starts as far in as it is told
  assert.deepEqual(wrap('one two three four', 4), ['one ', 'two ', 'three ', 'four']);
  console.log('lib: wrapping');
}

// ---- wrapping plain words ----
{
  const byLetters = (text: string) => text.length;
  assert.deepEqual(wrapWords('one two three four', 10, byLetters), ['one two', 'three four']);
  assert.deepEqual(wrapWords('  one   two  ', 10, byLetters), ['one two'], 'spaces between words are one space, and none at the ends');
  assert.deepEqual(wrapWords('abcdefghijklmnop q', 10, byLetters), ['abcdefghijklmnop', 'q'], 'a word is never cut');
  assert.deepEqual(wrapWords('', 10, byLetters), []);
  // a measure that rounds is asked about the whole line, so its rounding is not added up word by word
  const roundedUp = (text: string) => Math.ceil(text.length * 2.4);
  assert.deepEqual(wrapWords('aa aa aa aa', 27, roundedUp), ['aa aa aa aa'], '11 letters are 26.4 wide: they fit in 27');

  const more = (line: string) => line + '…';
  assert.deepEqual(atMostLines(['a', 'b', 'c'], 2, more), ['a', 'b…']);
  assert.deepEqual(atMostLines(['a', 'b'], 2, more), ['a', 'b']);
  console.log('lib: wrapping words');
}

// ---- remembering ----
{
  const workedOut: object[] = [];
  const sizeOf = oncePerObject((thing: { size: number }) => { workedOut.push(thing); return thing.size * 2; });
  const small = { size: 1 }, big = { size: 5 };
  assert.equal(sizeOf(small), 2); assert.equal(sizeOf(small), 2); assert.equal(sizeOf(big), 10);
  assert.deepEqual(workedOut, [small, big], 'each object is worked out once');

  const remembered = rememberedPerObject<number>();
  const node = {}, other = {};
  let worked = 0;
  const work = () => ++worked;
  assert.equal(remembered(node, 'a', work), 1);
  assert.equal(remembered(node, 'a', work), 1, 'the same object and key is worked out once');
  assert.equal(remembered(node, 'b', work), 2, 'another key is worked out');
  assert.equal(remembered(other, 'a', work), 3, 'another object is worked out');

  const byName = rememberedByName<number>(2);
  assert.equal(byName('a', work), 4);
  assert.equal(byName('a', work), 4, 'the same name is worked out once');
  assert.equal(byName('b', work), 5);
  assert.equal(byName('c', work), 6, 'a third name empties a store that holds two');
  assert.equal(byName('a', work), 7, 'so the first is worked out again');
  console.log('lib: remembering');
}

// ---- where a ray meets a run ----
{
  const right = { x: 1, y: 0 }, down = { x: 0, y: 1 }, left = { x: -1, y: 0 };
  // a triangle 96 wide and 80 high, pointing up
  const triangle = [{ x: 48, y: 0 }, { x: 96, y: 80 }, { x: 0, y: 80 }, { x: 48, y: 0 }];
  assert.equal(distanceToRun({ x: 0, y: 40 }, right, triangle), 24, 'from the left of its box, halfway down, the sloping side is 24 in');
  assert.equal(distanceToRun({ x: 96, y: 40 }, left, triangle), 24, 'and the same from the right');
  assert.equal(distanceToRun({ x: 48, y: 0 }, down, triangle), 0, 'its point is on the top of its box');
  assert.equal(distanceToRun({ x: 0, y: 80 }, right, triangle), 0, 'a ray that starts on a corner has met it');
  // the nearest of several meetings counts
  assert.equal(distanceToRun({ x: 24, y: 40 }, right, triangle), 0, 'starting on a side');
  assert.equal(distanceToRun({ x: 30, y: 40 }, right, triangle), 42, 'from inside, the far side');
  // nothing in the way
  assert.equal(distanceToRun({ x: 0, y: 100 }, right, triangle), undefined, 'a ray that passes below it never meets it');
  assert.equal(distanceToRun({ x: 100, y: 40 }, right, triangle), undefined, 'nor one that starts past it');
  // a stretch the ray runs along is not a meeting: only its ends on other stretches are
  const box = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 0, y: 0 }];
  assert.equal(distanceToRun({ x: 0, y: 0 }, down, box), 0, 'from a corner, along a side');
  assert.equal(distanceToRun({ x: 0, y: 5 }, right, []), undefined, 'a run with nothing in it');
  console.log('lib: where a ray meets a run');
}

// ---- markdown, read by the project's parser ----
{
  const said = (text: string) => markdownLines(text).map(line => (line.lead ?? '') + line.runs.map(run => run.text).join(''));
  // what a hand-written reader got wrong
  assert.deepEqual(said('- item\ncontinues here'), ['• item continues here'], 'a list item carries on over its next line');
  assert.deepEqual(said('***both***'), ['both']);
  assert.deepEqual(said('~~gone~~'), ['gone']);
  assert.deepEqual(said('Title\n====='), ['Title']);
  assert.deepEqual(said('|a|b|'), ['|a|b|'], 'one row of bars is not a table');
  assert.deepEqual(said('1. one\n1. two\n1. three'), ['1. one', '2. two', '3. three']);
  // what is not markdown stays as written
  assert.deepEqual(said('a - b, x > y, 5 * 3 * 2, snake_case_name, A & B < C'), ['a - b, x > y, 5 * 3 * 2, snake_case_name, A & B < C']);
  assert.deepEqual(said('- a\n  - nested\n- b'), ['• a', '• nested', '• b']);
  assert.deepEqual(said('line one  \nline two'), ['line one', 'line two']);
  assert.deepEqual(said('> [!NOTE] careful'), ['careful']);
  assert.deepEqual(said(''), []);
  assert.deepEqual(markdownLines(7), []);
  console.log('lib: markdown');
}
