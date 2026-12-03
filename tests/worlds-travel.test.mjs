import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TRIP_PLANETS, TRIP_TIMELINE, rocketTripMarkup } from '../dist/rocket-trip.js';
import { adventureMenu } from '../dist/adventure.js';
import { normalizeProgress } from '../dist/engine.js';
import { PLANET_FACTS, nextFactId, markFactTold } from '../dist/planet-facts.js';
import { LINES } from '../dist/story-script.js';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('The rocket trip plays its parts in order and ends', () => {
  const order = ['board', 'countdown', 'liftoff', 'space', 'land', 'arrive', 'end'];
  for (let i = 1; i < order.length; i++) assert.ok(TRIP_TIMELINE[order[i]] > TRIP_TIMELINE[order[i - 1]], order[i]);
  assert.ok(TRIP_TIMELINE.end <= 25000, 'short enough to watch every time');
});

test('The trip goes from one world’s map, through space, to the next world’s map', () => {
  const earthToMars = rocketTripMarkup({ from: 0, to: 1, lang: 'en' });
  assert.match(earthToMars, /journey-map\.webp/);
  assert.match(earthToMars, /mars-map\.webp/);
  assert.match(earthToMars, /planet-earth/);
  assert.match(earthToMars, /planet-mars/);
  assert.match(earthToMars, /trip-skip/);
  const marsToNeptune = rocketTripMarkup({ from: 1, to: 2, lang: 'tr' });
  assert.match(marsToNeptune, /ice-map\.webp/);
  assert.match(marsToNeptune, /Geç/);
  assert.deepEqual(TRIP_PLANETS, ['earth', 'mars', 'neptune']);
});

test('KAŞİF’s trip lines are written and voiced in both languages', () => {
  for (const planet of ['mars', 'neptune']) for (const part of ['board', 'space', 'land']) {
    const id = `trip-${part}-${planet}`;
    assert.ok(LINES[id]?.en && LINES[id]?.tr, id);
    for (const lang of ['en', 'tr']) assert.ok(existsSync(new URL(`../dist/assets/voice/${lang}/${id}.mp3`, import.meta.url)), `${lang}/${id}`);
  }
});

test('Every crystal of Earth or Mars offers the flight; Neptune, the last world, does not', () => {
  const app = read('dist/app.js');
  assert.match(app, /const trip = final && completedCount\(activeChapter\) === chapterMissionCount\(activeChapter\)/);
  assert.match(app, /data-dialog="fly"/);
  assert.match(app, /if \(action === 'fly'\) flyToNextWorld\(\)/);
  assert.match(app, /openAdventureMap\(to, 0\);\s*const planet/);
  assert.match(read('dist/index.html'), /rocket-trip\.css/);
});

test('Only Earth missions 1–2 explain what to do; every other mission opens with a planet fact', () => {
  const app = read('dist/app.js');
  const has = snippet => assert.ok(app.includes(snippet), snippet);
  has("const teachingMission = () => activeChapter === 0 && level().id <= 2;");
  has("missionFactId = chooseMissionFact(); render("); // picked when a mission opens
  has('if (missionFactId) entries.push(spoken(missionFactId));'); // said instead of the tip
  has('missionCompanionMarkup(mission, activeChapter, lang, missionFactId ? factText(missionFactId, lang) : null)'); // and kept in the bubble
  has('popUpCompanion(nudge || cheer);'); // the success box has only the cheer
  assert.doesNotMatch(app, /popUpCompanion\([^)]*factId/);
  assert.doesNotMatch(app, /text\('Hint', 'İpucu'\)/, 'no Hint button');
});

test('A fact never comes twice until every fact of that planet has been told', () => {
  assert.equal(nextFactId(0, 4, []), 'fact-earth-4'); // the mission's own fact first
  let told = [];
  const heard = [];
  // Replaying the same Mars mission again and again still brings a new fact each time.
  for (let n = 0; n < PLANET_FACTS.mars.length; n++) {
    const id = nextFactId(1, 2, told);
    assert.ok(!heard.includes(id), `${id} repeated`);
    heard.push(id);
    told = markFactTold(told, id);
  }
  assert.equal(new Set(heard).size, PLANET_FACTS.mars.length);
  // Then the round starts again, but not with the fact just told.
  assert.notEqual(nextFactId(1, 2, told), heard.at(-1));
  // Other planets keep their own lists.
  told = markFactTold(markFactTold([], 'fact-earth-1'), 'fact-mars-1');
  assert.equal(nextFactId(0, 1, told), 'fact-earth-2');
  assert.equal(nextFactId(2, 1, told), 'fact-neptune-1');
  assert.deepEqual(markFactTold('broken', 'fact-earth-3'), ['fact-earth-3']);
  const app = read('dist/app.js');
  assert.ok(app.includes('save(TOLD_FACTS, markFactTold(told, id));'));
});

test('PLAY starts right away; the name is written on the certificate', () => {
  const app = read('dist/app.js');
  assert.doesNotMatch(app, /askNameFirst|data-explorer-name/);
  assert.ok(app.includes("classList.toggle('is-empty', !input.value.trim())"), 'an empty name line glows');
  assert.ok(app.includes("if (input && !input.value.trim()) { input.focus();"), 'Save as PDF asks for the name first');
  assert.match(read('dist/certificate.js'), /data-certificate-name/);
});

test('Too many blocks: the counter pulses and glows red', () => {
  const css = read('dist/puzzle-workspace.css');
  assert.ok(css.includes('.program-budget.is-over-target{animation:budget-pulse'));
  assert.ok(/\.program-budget\.is-over-target:after\{[^}]*animation:budget-glow/.test(css));
});

test('The speech bubble tail is one turned square in the bubble’s own colours', () => {
  const css = ['mission-companion', 'puzzle-workspace', 'level-viewport', 'tablet', 'story'].map(name => read(`dist/${name}.css`)).join('\n');
  assert.ok(!css.includes('skewY'));
  assert.ok(!/companion-bubble:after\{[^}]*background:#/.test(css), 'tail colours come from --tail-bg');
  assert.ok(css.includes('.mission-companion .companion-bubble{--tail-bg:#fff8ea;--tail-line:#ffb238'));
  assert.ok(css.includes('html[data-theme=dark] .mission-companion .companion-bubble{--tail-bg:#12293d;--tail-line:#ffb238'));
});

test('The maps have no extra robot standing on them', () => {
  for (const chapter of [0, 1, 2]) {
    const html = adventureMenu({ page: 'map', chapter, world: 0, lang: 'en', progress: normalizeProgress(null), sound: true, theme: 'dark', unlockAll: true });
    assert.doesNotMatch(html, /map-fact/);
  }
  assert.doesNotMatch(read('dist/adventure.css'), /\.map-fact/);
});

test('KAŞİF’s speech bubble always draws above him, so his jumps never hide the words', () => {
  const css = read('dist/mission-companion.css');
  const z = selector => Number(css.match(new RegExp(`^\\${selector}\\{[^}]*z-index:(\\d+)`, 'm'))?.[1]);
  assert.ok(z('.companion-bubble') > z('.companion-robot'));
});

test('Every map drifts gently (fog, dust, clouds) without repainting the picture', () => {
  const css = read('dist/adventure.css');
  for (const planet of ['earth', 'mars', 'neptune']) assert.match(css, new RegExp(`\\.weather-${planet} \\.wx-a\\{background-image`));
  assert.match(css, /@keyframes wx-drift\{from\{transform:translate3d\(0,0,0\)\}to\{transform:translate3d\(-50%,0,0\)\}\}/);
  assert.match(css, /html\[data-scenery-motion=off\] \.map-weather \.wx\{animation:none\}/);
});

test('Turning the tablet does not turn the game', () => {
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android:screenOrientation="sensorLandscape"/);
  assert.match(read('dist/manifest.webmanifest'), /"orientation": "landscape"/);
  assert.match(read('dist/tablet.js'), /orientation\?\.lock\?\.\('landscape'\)/);
});

test('The CODE KAŞİF logo is the game brand, and the robot is the app icon', async () => {
  const { brandMarkup } = await import('../dist/brand.js');
  assert.match(brandMarkup(), /code-kasif-logo\.webp/);
  for (const file of ['dist/assets/code-kasif-logo.webp', 'dist/assets/app-icon-192.png', 'dist/assets/app-icon-512.png', 'dist/assets/favicon-64.png'])
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground'])
    assert.ok(existsSync(new URL(`../android/app/src/main/res/mipmap-${d}/${f}.png`, import.meta.url)), `${d}/${f}`);
  assert.match(read('dist/index.html'), /favicon-64\.png/);
});
