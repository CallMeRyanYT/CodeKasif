import test from 'node:test';
import assert from 'node:assert/strict';
import { adventureMenu, EXPLORER_ROUTE, MARS_ROUTE, ICE_ROUTE } from '../dist/adventure.js';
import { normalizeProgress } from '../dist/engine.js';

const options = { page: 'map', chapter: 0, world: 0, lang: 'en', progress: normalizeProgress(null), sound: true, theme: 'dark', unlockAll: true };
test('The Explorer, Mars and the ice world show fifteen missions each', () => {
  const indices = [adventureMenu(options)]
    .flatMap(html => [...html.matchAll(/data-level="(\d+)"/g)].map(m => Number(m[1])));
  assert.deepEqual(indices, Array.from({length:15},(_,i)=>i));
  assert.equal([...adventureMenu({...options, chapter: 1}).matchAll(/data-level="(\d+)"/g)].length, 15);
  assert.equal([...adventureMenu({...options, chapter: 2}).matchAll(/data-level="(\d+)"/g)].length, 15);
  for (let world = 0; world < 3; world++) assert.doesNotMatch(adventureMenu({...options,world}), / disabled/);
});
test('Map can enforce progression when debug access ends and shows earned stars', () => {
  const progress = normalizeProgress(null); progress.stars[0] = 3;
  const html = adventureMenu({...options,progress,unlockAll:false});
  assert.match(html, /★ 3 \/ 45/);
  assert.equal([...html.matchAll(/ disabled/g)].length,13);
  assert.match(html, /data-level="1"\s+aria-label/);
});
test('Chapter one totals exclude saved stars beyond mission fifteen', () => {
  const progress = normalizeProgress(null); progress.stars[0] = 2; progress.stars[15] = 3;
  const first = adventureMenu({...options, progress});
  assert.match(first, /★ 2 \/ 45/);
  assert.match(first, /15 MISSIONS · 3 WORLDS/);
  assert.doesNotMatch(first, /16–20/);
  assert.match(adventureMenu({...options, chapter: 2, progress}), /2 of 45 stars/, 'the ice world counts its own fifteen missions');
});

test('Explorer uses the wide island map and ends at the rocket launch pad', () => {
  assert.equal(EXPLORER_ROUTE.length, 15);
  const html = adventureMenu(options);
  EXPLORER_ROUTE.forEach(([x, y]) => assert.match(html, new RegExp(`--x:${x}%;--y:${y}%`)));
  // Mission fifteen sits on the launch pad beside the painted rocket, top right.
  const [x, y] = EXPLORER_ROUTE.at(-1);
  assert.ok(x > 78 && y < 25);
  // Every mission stays on the island's road, never out in the sky.
  EXPLORER_ROUTE.forEach(([px, py]) => assert.ok(px > 10 && px < 90 && py > 15 && py < 70));
  assert.match(html, /src="\/assets\/journey-map\.webp"/);
  assert.match(html, /mission-node [^"]*node-finale"[^>]*data-level="14"/);
  assert.match(html, /map-layout map-layout-fitted/);
  // The map is the main thing: no world cards, and stars and crystals sit top right.
  assert.doesNotMatch(html, /world-legend|map-sidepanel|star-progress/);
  assert.match(html, /class="map-hud"[\s\S]*star\.svg[\s\S]*crystal\.svg[\s\S]*class="adventure-tools"/);
  assert.match(html, /data-illustration="birds"/);
});
test('Level cards show just the translated chapter names', () => {
  const en = adventureMenu({...options,page:'chapters'});
  const tr = adventureMenu({...options,page:'chapters',lang:'tr'});
  for (const name of ['EXPLORER','INVENTOR','CODE MASTER']) assert.ok(en.includes(name));
  for (const name of ['KAŞİF','MUCİT','KOD USTASI']) assert.ok(tr.includes(name));
  assert.doesNotMatch(en, /Ages 4–7|Preview · shared training missions|15 missions · 3 worlds/);
});

test('Home animates the original illustration and the island map’s water flows',()=>{
  const home=adventureMenu({...options,page:'home'});
  assert.match(home,/data-illustration="robot"/);
  assert.doesNotMatch(home,/menu-robot scene-host/);
  const map=adventureMenu(options);
  // The water mask is traced from the painting itself (illustration-motion.js waterMask).
  assert.match(map,/class="water-texture" data-illustration="water" data-water="wide" data-src="\/assets\/journey-map\.webp" aria-hidden/);
  assert.doesNotMatch(map,/data-mask=/);
  assert.match(map,/data-illustration="birds"/);
  assert.doesNotMatch(map,/river-current|waterfall-mist/);
  // Names are HTML text, never URL-encoded ("Wake%20Up").
  assert.doesNotMatch(map,/%20|%u[0-9A-F]{4}/);
});

test('The ice world uses the wide ice map: fifteen missions on its snow road, ending at the orb station',()=>{
  const ice=adventureMenu({...options,chapter:2});
  assert.match(ice,/\/assets\/ice-map\.webp/);
  assert.match(ice,/map-layout map-layout-fitted/);
  assert.match(ice,/mission-node [^"]*node-finale"[^>]*data-level="14"/);
  assert.match(ice,/Mission 1: Repeat It!/);
  assert.match(ice,/class="map-traveler"/);
  assert.equal(ICE_ROUTE.length, 15);
  ICE_ROUTE.forEach(([x, y]) => assert.ok(x > 10 && x < 92 && y > 10 && y < 80, 'on the ice, inside the picture'));
  // The finale sits at the orb station, top right.
  assert.ok(ICE_ROUTE.at(-1)[0] > 75 && ICE_ROUTE.at(-1)[1] < 25);
  // Still: no falling snow, water or birds (they kept tablets redrawing the map).
  assert.doesNotMatch(ice,/class="snowfall"|data-illustration="water"|flying-bird/);
});

test('Mars uses the wide Mars map with a rover trail and its own names, and no water or birds',()=>{
  const mars=adventureMenu({...options,chapter:1});
  assert.match(mars,/\/assets\/mars-map\.webp/);
  assert.match(mars,/map-layout map-layout-fitted/);
  assert.match(mars,/class="mars-trail"/);
  assert.match(mars,/mission-node [^"]*node-finale"[^>]*data-level="14"/);
  assert.match(mars,/Mission 1: First Steps/);
  assert.match(mars,/class="map-traveler"/);
  assert.equal(MARS_ROUTE.length, 15);
  MARS_ROUTE.forEach(([x, y]) => assert.ok(x > 10 && x < 95 && y > 12 && y < 72, 'on the desert, inside the picture'));
  assert.doesNotMatch(mars,/\/assets\/mars-terrain.webp|data-illustration="water"|flying-bird/);
  const chapters=adventureMenu({...options,page:'chapters'});
  const inventor=chapters.match(/<article[^>]*planet-1[\s\S]*?<\/article>/)?.[0];
  assert.ok(inventor);
  assert.doesNotMatch(inventor,/data-illustration="water"|flying-bird/);
});
