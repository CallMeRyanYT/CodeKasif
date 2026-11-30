import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LEVELS, simulate, scoreRun, missionTargetProgram, programBlockCount, directionCountsAvailable, expandProgram, availableActions } from '../dist/engine.js';
import { chapterMission } from '../dist/opening-missions.js';
import { chapterMissionCount, isBoardChapter } from '../dist/chapter-config.js';
import { ICE_MAZES, iceTip } from '../dist/ice-missions.js';
import { ROTATE_BLOCKS, buildRotateMaze } from '../dist/rotate-mazes.js';
import { missionTip } from '../dist/mission-companion.js';
import { certificateText, certificateMarkup } from '../dist/certificate.js';
import { certificateFileName } from '../dist/certificate-pdf.js';
import { LINES, voicePath } from '../dist/story-script.js';

const ice = id => chapterMission(LEVELS[id - 1], 2);

test('World 3: fifteen ice missions on the 2D board with Forward, turns and Repeat', () => {
  assert.equal(chapterMissionCount(2), 15);
  assert.ok(isBoardChapter(2));
  for (let id = 1; id <= 15; id++) {
    const level = ice(id);
    assert.equal(level.theme, 'ice');
    assert.equal(level.curriculum, 2);
    assert.deepEqual(availableActions(level), ROTATE_BLOCKS);
    assert.equal(level.loops, true, `mission ${id} has the Repeat block`);
    assert.equal(directionCountsAvailable(level), false, 'repeats come from Repeat, not + and − on blocks');
    assert.throws(() => expandProgram(level, [{ type: 'forward', count: 3 }]), /invalid-block/);
    assert.deepEqual(level.names, ICE_MAZES[id].names);
    assert.equal(level.quiz, null);
  }
});

test('Every ice mission is won by its answer and by its Repeat program, with full stars', () => {
  for (let id = 1; id <= 15; id++) {
    const level = ice(id);
    assert.equal(simulate(level, level.solution).won, true, `mission ${id}`);
    const best = missionTargetProgram(level), state = simulate(level, best);
    assert.equal(state.won, true, `mission ${id} Repeat program`);
    assert.equal(scoreRun(level, state, programBlockCount(best)), 3, `mission ${id}`);
    assert.ok(best.some(block => block.type === 'repeat'), `mission ${id} is best with a Repeat`);
  }
});

test('Repeat is worth more and more: later missions save many blocks', () => {
  const saved = id => ice(id).solution.length - programBlockCount(missionTargetProgram(ice(id)));
  assert.deepEqual(missionTargetProgram(ice(1)), [{ type: 'repeat', count: 5, body: [{ type: 'forward' }] }], 'mission 1: one block inside Repeat');
  assert.ok(saved(6) >= 15, 'the stairs repeat a whole pattern');
  assert.deepEqual(missionTargetProgram(ice(6))[0].body.map(block => block.type), ['forward', 'turnRight', 'forward', 'turnLeft']);
  assert.ok(saved(14) > saved(2), 'the spiral saves more than a corner');
  assert.ok(ice(15).solution.length > ice(1).solution.length * 4, 'the finale is long');
});

test('Keys and gates: fetch the key from a dead end, turn round, and open the gate', () => {
  for (const id of [12, 15]) {
    const grid = ice(id).grid.join('');
    assert.ok(grid.includes('K') && grid.includes('D'), `mission ${id}`);
  }
  // Going straight to the gate without the key bumps into it.
  assert.equal(simulate(ice(12), [{ type: 'repeat', count: 5, body: [{ type: 'forward' }] }]).error, 'door');
  assert.ok(ice(12).solution.filter(block => block.type === 'turnRight').length >= 2, 'turning round is part of the answer');
  assert.throws(() => buildRotateMaze({ start: [0, 0], heading: 'right', route: 'R2 L1' }), /crosses itself/, 'only key routes may walk back');
});

test('KAŞİF’s ice tips guide without giving answers; mission 1 introduces Repeat', () => {
  for (let id = 1; id <= 15; id++) {
    for (const lang of ['en', 'tr']) {
      const tip = missionTip(ice(id), 2, lang);
      assert.equal(tip, iceTip(id, lang));
      assert.ok(tip.length > 20);
      assert.doesNotMatch(tip, lang === 'en' ? /\b(left|right|up|down|[0-9]+)\b/i : /\b(sağa|sola|yukarı|aşağı|[0-9]+)\b/i, `mission ${id} ${lang}`);
    }
  }
  assert.match(iceTip(1, 'en'), /inside Repeat.*\+/);
  assert.match(iceTip(1, 'tr'), /Tekrarla.*\+/);
  assert.ok(LINES['ice-hello'] && /repeat/i.test(LINES['ice-hello'].en));
  assert.ok(existsSync(`dist${voicePath('ice-hello', 'en')}`) && existsSync(`dist${voicePath('ice-hello', 'tr')}`));
});

test('The ice world has its own Code Master certificate and file name', () => {
  for (const lang of ['en', 'tr']) {
    const words = certificateText({ lang, world: 2 }), html = certificateMarkup({ lang, world: 2 });
    assert.notEqual(words.title, certificateText({ lang, world: 1 }).title);
    assert.match(html, /certificate-world-2/);
    for (const key of ['eyebrow', 'title', 'reason']) assert.ok(html.includes(words[key]));
  }
  assert.equal(certificateText({ world: 2 }).title, 'Code Master');
  assert.equal(certificateFileName('Ali', 'en', 2), 'KASIF-Ice-Certificate-Ali.pdf');
  assert.doesNotMatch(certificateText({ world: 1 }).reason, /repeat/i, 'Mars is about turning now');
});
