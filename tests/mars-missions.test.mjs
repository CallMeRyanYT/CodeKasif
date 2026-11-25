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

test('World 2 has fifteen Mars missions on the 2D board, with + and − repeats', () => {
  assert.equal(chapterMissionCount(1), 15);
  assert.ok(isBoardChapter(0) && isBoardChapter(1) && !isBoardChapter(2));
  for (let id = 1; id <= 15; id++) {
    const level = mars(id);
    assert.equal(level.theme, 'mars');
    assert.equal(level.curriculum, 1);
    assert.equal(level.robotRelative, false, 'compass arrows, like the Explorer');
    assert.equal(level.grid.length, 8);
    assert.ok(level.grid.every(row => row.length === 8));
    assert.equal(directionCountsAvailable(level), true);
    assert.equal(expandProgram(level, [{ type: level.solution[0].type, count: 3 }]).length, 3);
    assert.deepEqual(level.names, MARS_MAZES[id].names);
  }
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

test('The missions get harder: repeats first, then turns, crystals, dead ends and locked gates', () => {
  const blocks = id => programBlockCount(missionTargetProgram(mars(id)));
  const steps = id => mars(id).solution.length;
  assert.equal(blocks(1), 1, 'mission 1 is one block repeated: the + lesson');
  assert.ok(steps(1) >= 7, 'too long to build one tile at a time');
  assert.ok(steps(15) > steps(1) * 3 && blocks(15) >= 8, 'the finale is long and has many parts');
  // Crystals need the Collect block from mission 7.
  for (let id = 1; id <= 6; id++) assert.ok(!availableActions(mars(id)).includes('collect'), `mission ${id}`);
  for (const id of [7, 8, 12, 14, 15]) assert.ok(availableActions(mars(id)).includes('collect'), `mission ${id}`);
  // Gates: going straight without the key bumps into the gate.
  for (const id of [10, 12, 15]) {
    const level = mars(id);
    assert.ok(level.grid.join('').includes('K') && level.grid.join('').includes('D'), `mission ${id} has a key and a gate`);
  }
  assert.equal(simulate(mars(10), [{ type: 'right', count: 5 }]).error, 'door');
  // Dead ends: counting one too many leads off the road.
  assert.equal(simulate(mars(9), [{ type: 'up', count: 7 }, { type: 'right', count: 3 }]).error, 'wall');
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
  assert.match(marsTip(1, 'en'), /\+/, 'the first mission teaches +');
  assert.match(marsTip(7, 'en'), /Collect/);
  assert.match(marsTip(10, 'en'), /key/);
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
