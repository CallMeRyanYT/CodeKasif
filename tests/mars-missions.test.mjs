import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LEVELS, simulate, scoreRun, missionTargetProgram, programBlockCount, directionCountsAvailable, expandProgram, availableActions, normalizeProgress } from '../dist/engine.js';
import { chapterMission } from '../dist/opening-missions.js';
import { chapterMissionCount, isBoardChapter } from '../dist/chapter-config.js';
import { MARS_MAZES, buildMarsMaze, marsTip } from '../dist/mars-missions.js';
import { missionTip } from '../dist/mission-companion.js';
import { certificateText, certificateMarkup } from '../dist/certificate.js';
import { certificateFileName } from '../dist/certificate-pdf.js';
import { LINES, voicePath } from '../dist/story-script.js';

const mars = id => chapterMission(LEVELS[id - 1], 1);

test('World 2 has fifteen Mars missions on the 2D board; Repeat blocks from mission 2, no + and − on arrows', () => {
  assert.equal(chapterMissionCount(1), 15);
  assert.ok(isBoardChapter(0) && isBoardChapter(1) && !isBoardChapter(2));
  for (let id = 1; id <= 15; id++) {
    const level = mars(id);
    assert.equal(level.theme, 'mars');
    assert.equal(level.curriculum, 1);
    assert.equal(level.robotRelative, false, 'compass arrows, like the Explorer');
    assert.equal(level.grid.length, 8);
    assert.ok(level.grid.every(row => row.length === 8));
    assert.equal(directionCountsAvailable(level), false, 'repeats come from the Repeat block, not + and − on arrows');
    assert.throws(() => expandProgram(level, [{ type: level.solution[0].type, count: 3 }]), /invalid-block/);
    assert.equal(level.loops, id >= 2, `mission ${id}`);
    assert.deepEqual(level.names, MARS_MAZES[id].names);
  }
  assert.equal(directionCountsAvailable(chapterMission(LEVELS[1], 2)), true, 'the oldest path keeps + and −');
});

test('Every Mars mission is won with full stars and every crystal, by its own answer', () => {
  for (let id = 1; id <= 15; id++) {
    const level = mars(id), state = simulate(level, level.solution);
    assert.equal(state.won, true, `mission ${id}`);
    assert.equal(state.crystals.length, level.grid.join('').split('C').length - 1, `mission ${id} collects every crystal`);
    const blocks = missionTargetProgram(level);
    assert.equal(scoreRun(level, state, programBlockCount(blocks)), 3, `mission ${id}`);
  }
});

test('Mission 1 is built block by block; mission 2 is the same road with a Repeat', () => {
  const one = mars(1), two = mars(2);
  assert.deepEqual(one.grid, two.grid, 'the same road');
  assert.equal(one.grid[3], '#S....E#', 'one tile shorter at each end than before');
  assert.equal(one.referenceProgram, null);
  assert.equal(programBlockCount(missionTargetProgram(one)), 5, 'five single blocks');
  assert.ok(missionTargetProgram(one).every(block => block.type === 'right' && !block.count));
  assert.deepEqual(missionTargetProgram(two), [{ type: 'repeat', count: 5, body: [{ type: 'right' }] }]);
  assert.equal(programBlockCount(missionTargetProgram(two)), 2, 'Repeat + one block inside');
});

test('The missions get harder: Repeats, then turns, patterns, crystals, dead ends and locked gates', () => {
  const blocks = id => programBlockCount(missionTargetProgram(mars(id)));
  const steps = id => mars(id).solution.length;
  for (let id = 2; id <= 15; id++) assert.ok(missionTargetProgram(mars(id)).some(block => block.type === 'repeat'), `mission ${id} is best with a Repeat`);
  assert.ok(steps(15) > steps(1) * 3 && blocks(15) >= 8, 'the finale is long and has many parts');
  // The zigzag repeats a whole pattern of moves.
  assert.deepEqual(missionTargetProgram(mars(7))[0].body.map(block => block.type), ['right', 'right', 'down', 'down']);
  // Crystals need the Collect block from mission 8.
  for (let id = 1; id <= 7; id++) assert.ok(!availableActions(mars(id)).includes('collect'), `mission ${id}`);
  for (const id of [8, 9, 13, 14, 15]) assert.ok(availableActions(mars(id)).includes('collect'), `mission ${id}`);
  // Gates: going straight without the key bumps into the gate.
  for (const id of [11, 13, 15]) assert.ok(mars(id).grid.join('').includes('K') && mars(id).grid.join('').includes('D'), `mission ${id} has a key and a gate`);
  assert.equal(simulate(mars(11), [{ type: 'repeat', count: 5, body: [{ type: 'right' }] }]).error, 'door');
  // Dead ends: repeating one too many ends on a tile that leads nowhere.
  const tooFar = simulate(mars(10), [{ type: 'repeat', count: 7, body: [{ type: 'up' }] }, { type: 'repeat', count: 3, body: [{ type: 'right' }] }]);
  assert.equal(tooFar.won, false);
  assert.equal(tooFar.error, 'wall');
});

test('Routes that leave the board are rejected when a maze is built', () => {
  assert.throws(() => buildMarsMaze({ start: [0, 0], route: 'L1' }), /leaves the board/);
  assert.deepEqual(buildMarsMaze({ start: [0, 0], route: 'R2 c D1' }).grid.slice(0, 2), ['S.C#####', '##E#####']);
});

test('KAŞİF’s Mars tips guide without giving answers, and explain collecting and keys', () => {
  for (let id = 1; id <= 15; id++) {
    for (const lang of ['en', 'tr']) {
      const tip = missionTip(mars(id), 1, lang);
      assert.equal(tip, marsTip(id, lang));
      assert.ok(tip.length > 20);
      // "the right number" means "correct", not a direction.
      assert.doesNotMatch(tip, lang === 'en' ? /\b(left|up|down|[0-9]+)\b|\bright\b(?! number)/i : /\b(sağa|sola|yukarı|aşağı|[0-9]+)\b/i, `mission ${id} ${lang}`);
    }
  }
  // The tips match what each mission asks for.
  assert.match(marsTip(1, 'en'), /one block under Start for every tile/);
  assert.doesNotMatch(marsTip(1, 'en'), /Repeat|\+/, 'mission 1 has no Repeat yet');
  assert.match(marsTip(2, 'en'), /inside Repeat.*\+/);
  assert.match(marsTip(2, 'tr'), /Tekrarla.*\+/);
  for (let id = 3; id <= 4; id++) assert.match(marsTip(id, 'en'), /Repeat/);
  assert.match(marsTip(8, 'en'), /Collect/);
  assert.match(marsTip(11, 'en'), /key/);
  for (let id = 1; id <= 15; id++) assert.doesNotMatch(marsTip(id, 'en'), /tap \+ to make it repeat|right number/, 'no tip still talks about + on arrows');
  assert.ok(LINES['mars-hello'] && existsSync(`dist${voicePath('mars-hello', 'en')}`) && existsSync(`dist${voicePath('mars-hello', 'tr')}`));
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
