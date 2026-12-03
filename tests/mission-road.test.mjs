import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { missionRoadSteps, missionRoadMarkup, alignMissionRoad } from '../dist/mission-road.js';

test('The road includes every mission, marks saved completions including gaps, and keeps one current mission', () => {
  const stars = [3, 0, 2, 0, 1];
  const steps = missionRoadSteps({ currentMission: 3, stars });
  assert.equal(steps.length, 30);
  assert.deepEqual(steps.filter(step => step.completed).map(step => step.mission), [1, 3, 5]);
  assert.deepEqual(steps.filter(step => step.current).map(step => step.mission), [3]);
  assert.equal(steps[2].completed, true);
  assert.equal(steps[29].mission, 30);
  assert.deepEqual(stars, [3, 0, 2, 0, 1]);
});

test('The compact bar shows every mission as a dot, with the number only on the current one', () => {
  const english = missionRoadMarkup({ currentMission: 2, stars: [3] });
  assert.match(english, /<nav class="mission-road" aria-label="Your mission journey"/);
  assert.doesNotMatch(english, /mission-road-scroll|mission-road-heading|complete</, 'no heading or scrolling row');
  assert.match(english, /data-level="0" data-tip="1\." aria-label="Mission 1, completed"><\/button>/);
  assert.match(english, /data-level="1" data-tip="2\." aria-label="Mission 2, not completed, current mission" aria-current="step"><span aria-hidden="true">2<\/span><\/button>/);
  assert.match(english, /data-level="29" data-tip="30\." aria-label="Mission 30, not completed"><\/button>/);
  assert.equal((english.match(/aria-current="step"/g) || []).length, 1);
  assert.equal((english.match(/<button /g) || []).length, 30);
  assert.doesNotMatch(english, /disabled|locked/);
  const turkish = missionRoadMarkup({ currentMission: 1, stars: [1, 2], lang: 'tr' });
  assert.match(turkish, /Görev yolculuğun/);
  assert.match(turkish, /Görev 1, tamamlandı, 1 yıldız, şu anki görev/);
});

test('Hovering a dot shows the mission number and its name, safely quoted', () => {
  const markup = missionRoadMarkup({ currentMission: 1, total: 3, names: ['First steps', 'Say "hi" & <go>'] });
  assert.match(markup, /data-tip="1\. First steps"/);
  assert.match(markup, /data-tip="2\. Say &quot;hi&quot; &amp; &lt;go>"/);
  assert.match(markup, /data-tip="3\."/, 'a mission without a name still shows its number');
  const css = readFileSync(new URL('../dist/mission-road.css', import.meta.url), 'utf8');
  assert.match(css, /content:attr\(data-tip\)/);
  assert.match(css, /@media\(hover:hover\)\{\.mission-road-node:hover:after\{opacity:1/);
  assert.doesNotMatch(css, /overflow/, 'nothing clips the hover label');
});

test('Partly finished missions are yellow dots, fully finished ones green', () => {
  const markup = missionRoadMarkup({ currentMission: 4, stars: [1, 2, 3] });
  assert.match(markup, /is-complete is-partial"><button[^>]+aria-label="Mission 1, completed, 1 star">/);
  assert.match(markup, /is-complete is-partial"><button[^>]+aria-label="Mission 2, completed, 2 stars">/);
  assert.match(markup, /class="mission-road-step is-complete"><button[^>]+aria-label="Mission 3, completed">/);
});

test('The play screen passes every mission name to the bar', () => {
  const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  assert.match(app, /names: LEVELS\.slice\(0, chapterMissionCount\(activeChapter\)\)\.map\(item => localized\(missionNames\(chapterMission\(item, activeChapter\), activeChapter\)\)\)/);
});

function boardFixture(wideScreen) {
  const listeners = new Map(), classes = new Set();
  const road = { style: {}, offsetHeight: 36, classList: { add: c => classes.add(c), remove: c => classes.delete(c) }, offsetParent: { getBoundingClientRect: () => ({ left: 26, top: 40 }) } };
  const plane = { clientWidth: 516, getBoundingClientRect: () => ({ left: 299, top: 200, width: 516, height: 516 }) };
  const host = { querySelector: selector => selector === '.mission-road' ? road : plane };
  const query = { matches: wideScreen, addEventListener: (type, fn) => listeners.set(`media-${type}`, fn), removeEventListener: type => listeners.delete(`media-${type}`) };
  const win = { matchMedia: () => query, addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: type => listeners.delete(type) };
  return { host, road, classes, listeners, win };
}

test('On wide screens the bar sits just above the board, as wide as its frame', () => {
  const wide = boardFixture(true);
  const stop = alignMissionRoad(wide.host, wide.win);
  assert.ok(wide.classes.has('is-over-board'));
  // Board frame is 8px; the bar is 10px above it: 200 - 8 - 10 - 36 = 146 on screen.
  assert.deepEqual(wide.road.style, { left: '265px', top: '106px', width: '532px' });
  assert.ok(wide.listeners.has('resize'));
  stop();
  assert.equal(wide.listeners.size, 0);
  const narrow = boardFixture(false);
  alignMissionRoad(narrow.host, narrow.win)();
  assert.equal(narrow.classes.has('is-over-board'), false, 'portrait and phones keep the bar in the header');
  assert.equal(narrow.road.style.left, '');
  assert.doesNotThrow(() => alignMissionRoad(null)());
});

test('Invalid inputs still produce a bounded road with exactly one current mission', () => {
  assert.equal(missionRoadSteps({ currentMission: -9 })[0].current, true);
  assert.equal(missionRoadSteps({ currentMission: 90 })[29].current, true);
  assert.equal(missionRoadSteps({ currentMission: NaN })[0].current, true);
  assert.equal(missionRoadSteps({ total: 999 }).length, 30);
  assert.equal(missionRoadSteps({ total: 0 }).length, 30);
  assert.equal(missionRoadSteps({ stars: [NaN, Infinity, '3', -2] }).filter(step => step.completed).length, 0);
  assert.doesNotThrow(() => missionRoadMarkup({ stars: null, names: null }));
});

