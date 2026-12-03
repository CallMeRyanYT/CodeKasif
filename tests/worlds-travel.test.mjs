import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TRIP_PLANETS, TRIP_TIMELINE, rocketTripMarkup } from '../dist/rocket-trip.js';
import { adventureMenu } from '../dist/adventure.js';
import { normalizeProgress } from '../dist/engine.js';
import { PLANET_FACTS } from '../dist/planet-facts.js';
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

test('KAŞİF tells the planet fact during the mission, not at the end', () => {
  const app = read('dist/app.js');
  const has = snippet => assert.ok(app.includes(snippet), snippet);
  has('scheduleMissionFact();'); // planned when a mission opens
  has('companion.say([spoken(id)], { interrupt: false })'); // waits its turn, never cuts in
  has("if (running || companion.busy || document.querySelector('dialog[open]'))");
  has('popUpCompanion(nudge || cheer);'); // the success box has only the cheer
  assert.doesNotMatch(app, /popUpCompanion\([^)]*factId/);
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
