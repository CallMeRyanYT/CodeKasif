import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LEVELS, simulate, scoreRun, missionTargetProgram, programBlockCount, directionCountsAvailable, expandProgram, availableActions, normalizeProgress } from '../dist/engine.js';
import { chapterMission } from '../dist/opening-missions.js';
import { chapterMissionCount, isBoardChapter } from '../dist/chapter-config.js';
import { MARS_MAZES, MARS_BLOCKS, buildMarsMaze, marsTip, turnsBetween } from '../dist/mars-missions.js';
import { missionTip } from '../dist/mission-companion.js';
import { certificateText, certificateMarkup } from '../dist/certificate.js';
import { certificateFileName } from '../dist/certificate-pdf.js';
import { LINES, voicePath } from '../dist/story-script.js';

const mars = id => chapterMission(LEVELS[id - 1], 1);

test('World 2: fifteen Mars missions with only Forward, Turn left and Turn right (no Repeat)', () => {
  assert.equal(chapterMissionCount(1), 15);
  assert.ok(isBoardChapter(0) && isBoardChapter(1) && isBoardChapter(2));
  assert.deepEqual(MARS_BLOCKS, ['forward', 'turnLeft', 'turnRight']);
  for (let id = 1; id <= 15; id++) {
    const level = mars(id);
    assert.equal(level.theme, 'mars');
    assert.equal(level.curriculum, 1);
    assert.deepEqual(availableActions(level), MARS_BLOCKS, `mission ${id}: no compass arrows, no Collect`);
    assert.equal(level.loops, false, `mission ${id}: Repeat is world 3's lesson`);
    assert.equal(level.referenceProgram, null);
    assert.equal(level.grid.length, 8);
    assert.ok(level.grid.every(row => row.length === 8));
    assert.equal(directionCountsAvailable(level), false, 'no + and − on blocks');
    assert.throws(() => expandProgram(level, [{ type: 'forward', count: 3 }]), /invalid-block/);
    assert.throws(() => expandProgram(level, [{ type: 'right' }]), /invalid-block/, 'compass arrows are gone');
    assert.deepEqual(level.names, MARS_MAZES[id].names);
    assert.ok(level.solution.every(block => MARS_BLOCKS.includes(block.type)));
    assert.ok(level.solution.length <= 22, `mission ${id} can be built by hand`);
  }
});

test('Every Mars mission is won with full stars by its own answer', () => {
  for (let id = 1; id <= 15; id++) {
    const level = mars(id), state = simulate(level, level.solution);
    assert.equal(state.won, true, `mission ${id}`);
    assert.equal(scoreRun(level, state, programBlockCount(missionTargetProgram(level))), 3, `mission ${id}`);
  }
});

test('Forward goes the way KAŞİF faces; turning does not move him', () => {
  const level = mars(3);
  assert.equal(level.heading, 'right');
  // Facing the wrong way, Forward bumps into the rocks.
  assert.equal(simulate(level, [{ type: 'forward' }]).error, 'wall');
  const turned = simulate(level, [{ type: 'turnLeft' }]);
  assert.equal(turned.heading, 'up');
  assert.deepEqual([turned.row, turned.col], [5, 2]);
  assert.deepEqual(turnsBetween('right', 'left'), ['turnRight', 'turnRight'], 'turning round is two turns');
  assert.deepEqual(turnsBetween('down', 'left'), ['turnRight'], 'facing you, his right is your left');
});

test('Missions 1–2 go straight ahead (Code.org’s first puzzles); mission 3 introduces both turns', () => {
  assert.deepEqual(mars(1).solution.map(block => block.type), ['forward', 'forward'], 'crystal two tiles ahead');
  assert.equal(mars(2).heading, 'down');
  assert.deepEqual(mars(2).solution.map(block => block.type), ['forward', 'forward', 'forward'], 'crystal three tiles below');
  const types = mars(3).solution.map(block => block.type);
  assert.ok(types.includes('turnLeft') && types.includes('turnRight') && types.includes('forward'));
  assert.equal(types[0], 'turnLeft', 'KAŞİF starts facing away from the road');
});

test('The missions follow Code.org’s maze ideas and get harder', () => {
  const steps = id => mars(id).solution.length;
  assert.ok(steps(14) > steps(3) * 2.5, 'the spiral is long');
  assert.equal(mars(5).heading, 'down', 'mission 5 starts facing the child');
  assert.deepEqual(mars(7).solution.slice(0, 2).map(block => block.type), ['turnRight', 'turnRight'], 'mission 7 turns all the way round');
  // Dead ends: one Forward too many ends on a tile that leads nowhere.
  const tooFar = simulate(mars(9), Array(6).fill({ type: 'forward' }));
  assert.equal(tooFar.won, false);
  assert.equal(tooFar.error, null);
  assert.equal(simulate(mars(9), Array(7).fill({ type: 'forward' })).error, 'wall');
});

test('Mission 15 is a quiz: four block sets, and only one reaches the crystal', () => {
  const level = mars(15);
  assert.equal(level.quiz.options.length, 4);
  const wins = level.quiz.options.map(option => simulate(level, option).won);
  assert.deepEqual(wins.filter(Boolean).length, 1);
  assert.equal(wins.indexOf(true), level.quiz.answer);
  assert.deepEqual(level.quiz.options[level.quiz.answer], level.solution);
  for (const option of level.quiz.options) assert.ok(option.every(block => MARS_BLOCKS.includes(block.type)), 'no Repeat in the choices');
  for (let id = 1; id <= 14; id++) assert.equal(mars(id).quiz, null);
});

test('Routes that leave the board or cross themselves are rejected when a maze is built', () => {
  assert.throws(() => buildMarsMaze({ start: [0, 0], heading: 'right', route: 'L1' }), /leaves the board/);
  assert.throws(() => buildMarsMaze({ start: [2, 2], heading: 'right', route: 'R1 D1 L1 U1' }), /crosses itself/);
  assert.deepEqual(buildMarsMaze({ start: [0, 0], heading: 'up', route: 'R2 D1' }).grid.slice(0, 2), ['S..#####', '##E#####']);
});

test('KAŞİF’s Mars tips guide without giving answers, and never mention Repeat', () => {
  for (let id = 1; id <= 15; id++) {
    for (const lang of ['en', 'tr']) {
      const tip = missionTip(mars(id), 1, lang);
      assert.equal(tip, marsTip(id, lang));
      assert.ok(tip.length > 20);
      assert.doesNotMatch(tip, lang === 'en' ? /\b(left|right|up|down|[0-9]+)\b|Repeat|\+/i : /\b(sağa|sola|yukarı|aşağı|[0-9]+)\b|Tekrarla|\+/i, `mission ${id} ${lang}`);
    }
  }
  assert.match(marsTip(3, 'en'), /looking.*Turn/i);
});

test('Mars has its own certificate and file name; its progress starts empty and separate', () => {
  for (const lang of ['en', 'tr']) {
    const words = certificateText({ lang, world: 1 }), html = certificateMarkup({ lang, world: 1 });
    assert.notEqual(words.title, certificateText({ lang, world: 0 }).title);
    assert.match(html, /certificate-world-1/);
    for (const key of ['eyebrow', 'title', 'reason']) assert.ok(html.includes(words[key]));
  }
  assert.equal(certificateText({ world: 1 }).title, 'Inventor Coder');
  assert.equal(certificateFileName('Ali', 'en', 1), 'KASIF-Mars-Certificate-Ali.pdf');
  assert.equal(normalizeProgress(null).stars.filter(Boolean).length, 0);
});
