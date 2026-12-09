import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { mapFxMarkup, EARTH_FX, MARS_FX, NEPTUNE_FX } from '../dist/map-fx.js';
import { adventureMenu } from '../dist/adventure.js';

const css = readFileSync(new URL('../dist/map-fx.css', import.meta.url), 'utf8');
const keyframes = [...css.matchAll(/@keyframes ([\w-]+)\{([^@]*?)\}\}/g)].map(([, name, body]) => ({ name, body }));

test('Every world map has its own living effects', () => {
  assert.match(mapFxMarkup(0), /class="map-fx fx-earth" aria-hidden="true"/);
  assert.match(mapFxMarkup(0), /fx-mist/);
  assert.match(mapFxMarkup(0), /fx-fly/);
  assert.match(mapFxMarkup(1), /class="map-fx fx-mars"/);
  assert.match(mapFxMarkup(1), /fx-devil/);
  assert.match(mapFxMarkup(1), /fx-ribbon/);
  assert.match(mapFxMarkup(2), /class="map-fx fx-neptune"/);
  assert.match(mapFxMarkup(2), /fx-swirl/);
  assert.match(mapFxMarkup(2), /fx-snow/);
  assert.equal(mapFxMarkup(3), '');
  for (const chapter of [0, 1, 2]) assert.match(adventureMenu({ page: 'map', chapter, world: 0, lang: 'en', progress: { stars: Array(15).fill(0) }, sound: false, theme: 'dark', unlockAll: true }), /class="map-fx fx-/);
});

test('Effects stay on the painting and stay light: a few dozen small layers per map', () => {
  for (const set of [EARTH_FX, MARS_FX, NEPTUNE_FX]) for (const list of Object.values(set)) for (const [x, y] of list) {
    if (typeof y !== 'number') continue;
    assert.ok(x >= -5 && x <= 105 && y >= -5 && y <= 105, `${x},${y} is on the map`);
  }
  for (const chapter of [0, 1, 2]) {
    const count = (mapFxMarkup(chapter).match(/<i /g) || []).length;
    assert.ok(count > 15 && count <= 60, `world ${chapter + 1} has ${count} effects`);
  }
});

test('Every effect animates only transform and opacity, so the map is never repainted', () => {
  assert.ok(keyframes.length >= 15);
  for (const { name, body } of keyframes) {
    const props = [...body.matchAll(/([a-z-]+):/g)].map(m => m[1]);
    for (const prop of props) assert.ok(['transform', 'opacity'].includes(prop), `${name} animates ${prop}`);
  }
});

test('Effects switch off with scenery motion and reduced motion, and rest while a child drags', () => {
  assert.match(css, /html\[data-scenery-motion=off\] \.map-fx\{display:none\}/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.map-fx\{display:none\}\}/);
  assert.match(css, /\.motion-resting \.map-fx i[^{]*\{animation-play-state:paused\}/);
  assert.match(css, /\.map-fx\{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1;contain:strict\}/);
  assert.match(readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8'), /<link rel="stylesheet" href="\/map-fx\.css">/);
});

test('Map effects use painted textures that exist and are decoded ahead on the world picker', async () => {
  const { MAP_PICTURES } = await import('../dist/map-fx.js');
  const css = readFileSync(new URL('../dist/map-fx.css', import.meta.url), 'utf8');
  const used = [...new Set([...css.matchAll(/url\('([^']+)'\)/g)].map(m => m[1]))];
  assert.ok(used.length >= 10, 'effects are drawn from textures');
  for (const src of used) {
    assert.ok(existsSync(new URL(`../dist${src}`, import.meta.url)), `${src} exists (npm: node scripts/make-fx-textures.mjs)`);
    assert.ok(MAP_PICTURES.includes(src), `${src} is warmed up before a map opens`);
  }
  for (const src of MAP_PICTURES) assert.ok(existsSync(new URL(`../dist${src}`, import.meta.url)), src);
  // Rotated clips and masks force extra GPU surfaces on the tablet.
  assert.doesNotMatch(css, /mask:|mask-image|filter:\s*blur/);
  assert.match(readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8'), /prewarmPictures\(MAP_PICTURES\)/);
});
