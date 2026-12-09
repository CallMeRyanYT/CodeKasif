#!/usr/bin/env node
// Refreshes the playable demo's copy of the game.
//
// The demo on the website (demo/index.html, shown in the "Try it" section) runs the
// game's own modules and stylesheets, so it looks and behaves like the real thing.
// They are copies: when the game's board, blocks, robot or styles change, run
//
//     node tools/sync-demo.mjs            (game build expected in ../dist)
//     node tools/sync-demo.mjs path/to/dist
//
// and redeploy the site. The only change made to the copies is the asset path:
// the game is served from the site root ("/assets/…"), the demo from a subfolder
// ("../assets/…"). demo/index.html, demo/demo-app.js and demo/demo.css belong to
// the website and are never overwritten.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(process.argv[2] || join(site, '..', 'dist'));

// Modules the demo imports (directly or through each other).
const MODULES = ['robot-motion.js', 'classroom2d.js', 'loop-blocks.js', 'puzzle-workspace.js', 'levels.js', 'engine.js',
  'chapter-one-boards.js', 'rotate-mazes.js', 'mars-missions.js', 'ice-missions.js', 'opening-missions.js', 'i18n.js', 'icons.js',
  'first-mission-guide.js', 'talking-robot.js', 'mission-companion.js', 'mission-road.js', 'brand.js', 'program-layout.js',
  'sounds.js', 'victory-celebration.js', 'motion-budget.js', 'route-preview.js', 'coach.js', 'companion-voice.js',
  'planet-facts.js', 'story-script.js'];
// Stylesheets of the play screen, in the order the game loads them.
const STYLES = ['factory.css', 'adventure.css', 'play.css', 'classroom2d.css', 'mission-companion.css', 'level-viewport.css',
  'puzzle-workspace.css', 'mission-road.css', 'victory-celebration.css', 'story.css', 'tablet.css'];
// Pictures the play screen shows (the rest of the site's pictures are already in assets/).
const ASSETS = ['code-kasif-logo.webp', 'kasif-talking.webp', 'chapter-one-classroom.webp', 'level-one-robot.webp',
  'level-one-robot-side.webp', 'level-one-robot-back.webp', 'level-one-rock.webp', 'level-one-bush.webp', 'level-one-crate.webp',
  'level-one-tree.webp', 'chapter-one-training.webp', 'icons/crystal.svg', 'icons/star.svg', 'icons/star-empty.svg'];

const relink = text => text.replaceAll("'/assets/", "'../assets/").replaceAll('"/assets/', '"../assets/')
  .replaceAll('`/assets/', '`../assets/').replaceAll('url(/assets/', 'url(../assets/');

await mkdir(join(site, 'demo'), { recursive: true });
for (const name of [...MODULES, ...STYLES]) {
  const text = relink(await readFile(join(dist, name), 'utf8'));
  if (/['"`(]\/assets\//.test(text)) console.warn(`! ${name}: an asset path was not relinked`);
  await writeFile(join(site, 'demo', name), text);
}
for (const name of ASSETS) {
  await mkdir(dirname(join(site, 'assets', name)), { recursive: true });
  await copyFile(join(dist, 'assets', name), join(site, 'assets', name));
}
console.log(`Demo refreshed from ${dist}: ${MODULES.length} modules, ${STYLES.length} stylesheets, ${ASSETS.length} pictures.`);
