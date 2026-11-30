import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOP, LOOP_END, newLoop, loopProgram, flattenLoops, carriedLength, loopDepthAt, loopCardCount, matchingLoopEnd } from '../dist/loop-blocks.js';
import { createPuzzleWorkspace, movePuzzleStack, removePuzzleBlock, puzzleBlockCount, CONNECTED_STACK } from '../dist/puzzle-workspace.js';
import { expandProgram, simulate, LEVELS } from '../dist/engine.js';
import { chapterMission } from '../dist/opening-missions.js';

const R = { type: 'right' }, D = { type: 'down' }, F = { type: 'forward' };
const loop = (count, ...body) => [{ type: LOOP, count }, ...body, { type: LOOP_END }];

test('A Repeat is a C of two cards that becomes the engine’s repeat, with keys back to the cards', () => {
  const cards = [D, ...loop(5, R), D];
  const { program, keys } = loopProgram(cards);
  assert.deepEqual(program, [D, { type: 'repeat', count: 5, body: [R] }, D]);
  // Engine keys light up the right card: "1.0" is the Right inside the Repeat (card 2).
  assert.equal(keys.get('0'), 0); assert.equal(keys.get('1'), 1); assert.equal(keys.get('1.0'), 2); assert.equal(keys.get('2'), 4);
  assert.deepEqual(flattenLoops(program), cards);
  assert.equal(loopCardCount(cards), 4, 'the bottom of the C is not a block of its own');
  assert.deepEqual(newLoop(), [{ type: LOOP, count: 2 }, { type: LOOP_END }]);
});

test('Unfinished Repeats are refused before running', () => {
  assert.throws(() => loopProgram(newLoop()), /loop-empty/);
  assert.throws(() => loopProgram([{ type: LOOP, count: 3 }, R]), /loop-open/);
  assert.throws(() => loopProgram([R, { type: LOOP_END }]), /loop-unmatched/);
  assert.throws(() => loopProgram([{ type: LOOP, count: 2 }, ...loop(2, R), { type: LOOP_END }]), /loop-nested/);
});

test('An ice mission runs a Repeat exactly like the same moves written out', () => {
  const level = chapterMission(LEVELS[0], 2); // world 3, mission 1: five tiles of road
  const { program } = loopProgram(loop(5, F));
  assert.equal(expandProgram(level, program).length, 5);
  assert.equal(simulate(level, program).won, true);
  assert.equal(simulate(level, loopProgram(loop(4, F)).program).won, false, 'one short of the crystal');
});

test('Dragging inside a Repeat stops at the bottom of its C; dragging the Repeat takes its whole C', () => {
  const cards = [D, ...loop(3, R, D), R];
  assert.equal(loopDepthAt(cards, 2), 1); assert.equal(loopDepthAt(cards, 5), 0);
  assert.equal(carriedLength(cards, 2), 2, 'the two blocks inside, not the C’s bottom or what follows');
  assert.equal(carriedLength(cards, 1), 5, 'the Repeat and everything below it, like Scratch');
  assert.equal(matchingLoopEnd(cards, 1), 4);
});

test('The workspace keeps every C whole: pairs from the palette, no nesting, delete keeps the inside', () => {
  let model = createPuzzleWorkspace();
  model = movePuzzleStack(model, { kind: 'palette', type: LOOP }, { kind: 'connect', stackId: CONNECTED_STACK, index: 0 });
  assert.deepEqual(model.connected.map(block => block.type), [LOOP, LOOP_END]);
  model = movePuzzleStack(model, { kind: 'palette', type: 'right' }, { kind: 'connect', stackId: CONNECTED_STACK, index: 1 });
  assert.deepEqual(model.connected.map(block => block.type), [LOOP, 'right', LOOP_END]);
  assert.equal(puzzleBlockCount(model), 2);
  // A second Repeat dropped inside the first is refused.
  assert.equal(movePuzzleStack(model, { kind: 'palette', type: LOOP }, { kind: 'connect', stackId: CONNECTED_STACK, index: 2 }), model);
  // The bottom of the C cannot be dragged away.
  assert.equal(movePuzzleStack(model, { kind: 'stack', stackId: CONNECTED_STACK, index: 2 }, { kind: 'free', x: 300, y: 300 }), model);
  // Dragging the block inside out of the C leaves the C closed.
  const out = movePuzzleStack(model, { kind: 'stack', stackId: CONNECTED_STACK, index: 1 }, { kind: 'free', x: 300, y: 300 });
  assert.deepEqual(out.connected.map(block => block.type), [LOOP, LOOP_END]);
  // Deleting the Repeat removes its C and keeps the block that was inside.
  assert.deepEqual(removePuzzleBlock(model, CONNECTED_STACK, 0).connected.map(block => block.type), ['right']);
  assert.equal(removePuzzleBlock(model, CONNECTED_STACK, 2), model, 'the bottom has no delete of its own');
});
