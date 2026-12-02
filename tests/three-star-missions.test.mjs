import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, simulate, scoreRun, missionTargetProgram, programBlockCount, requiresThreeStars, THREE_STAR_MISSIONS } from '../dist/engine.js';
import { chapterMission } from '../dist/opening-missions.js';

test('Missions 1–3 of every world need all three stars; later missions do not', () => {
  assert.equal(THREE_STAR_MISSIONS, 3);
  for (const index of [0, 1, 2]) assert.equal(requiresThreeStars(index), true, `mission ${index + 1}`);
  for (const index of [3, 4, 14]) assert.equal(requiresThreeStars(index), false, `mission ${index + 1}`);
  assert.equal(requiresThreeStars(-1), false);
  assert.equal(requiresThreeStars(undefined), false);
});

test('Three stars can be reached on missions 1–3 of every world', () => {
  for (const chapter of [0, 1, 2]) {
    for (let index = 0; index < THREE_STAR_MISSIONS; index++) {
      const level = chapterMission(LEVELS[index], chapter);
      const best = missionTargetProgram(level).length ? missionTargetProgram(level) : level.solution;
      const state = simulate(level, best);
      assert.equal(state.won, true, `world ${chapter + 1} mission ${index + 1}`);
      assert.equal(scoreRun(level, state, programBlockCount(best)), 3, `world ${chapter + 1} mission ${index + 1}`);
    }
  }
});

test('A run with extra blocks on an early mission is under three stars, so it is tried again', () => {
  const level = chapterMission(LEVELS[0], 2); // ice mission 1: Repeat 5 × Forward is the 3-star answer
  const longWay = level.solution; // five Forward blocks, no Repeat
  const state = simulate(level, longWay);
  assert.equal(state.won, true);
  assert.ok(scoreRun(level, state, programBlockCount(longWay)) < 3);
});

test('The game asks for a retry instead of saving a learning mission under three stars', () => {
  const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  assert.match(app, /score < 3 && bestBefore < 3 && needsThreeStars\(\)/);
  assert.match(app, /function showTryForThree\(/);
  assert.match(app, /data-dialog="again"/);
});

test('Under three stars on any mission, KAŞİF nudges the child to try again, in words that match his voice', async () => {
  const { REACTIONS, LINES } = await import('../dist/story-script.js');
  const { existsSync } = await import('node:fs');
  assert.ok(REACTIONS.retry.length >= 3);
  for (const id of REACTIONS.retry) {
    assert.ok(LINES[id]?.en && LINES[id]?.tr, id);
    for (const lang of ['en', 'tr']) assert.ok(existsSync(new URL(`../dist/assets/voice/${lang}/${id}.mp3`, import.meta.url)), `${lang}/${id} voiced`);
  }
  const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  assert.match(app, /Math\.max\(score, bestBefore\) < 3 \? spoken\(pick\(REACTIONS\.retry\)\)/);
  assert.match(app, /showSuccess\(score, previousStars, nudge, before\)/);
  assert.match(app, /popUpCompanion\(nudge \|\| cheer/);
});
