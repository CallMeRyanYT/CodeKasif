import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('Start over sits right of the block counter and clears the program, even mid-run', () => {
  const app = read('dist/app.js');
  assert.ok(app.includes('${programBudgetMarkup()}<button class="program-clear" type="button" data-action="clear"'));
  assert.ok(app.includes("aria-label=\"${text('Start over', 'Baştan başla')}\""));
  assert.ok(app.includes("case 'clear': cancelRun(); resetPuzzle(); repeatCount = 1; assisted = false; editProgram(true); break;"));
  const css = read('dist/puzzle-workspace.css');
  assert.ok(css.includes('.puzzle-heading>.program-clear{grid-column:3;justify-self:end'));
  assert.ok(JSON.parse(read('i18n/keys.json')).includes('Start over'));
});

test('Wide screens have no empty band at the top: the code panel starts right below the buttons', () => {
  const css = read('dist/puzzle-workspace.css');
  assert.ok(css.includes('.play-page.puzzle-mode{padding-top:10px;grid-template-rows:52px minmax(0,1fr);gap:8px}'));
  assert.ok(!css.includes('padding-top:clamp(14px,5vh,48px)'), 'the old gap above the board is gone');
});

test('The mouse cannot select text on the game, but typing fields stay selectable', () => {
  const css = read('dist/tablet.css');
  const always = css.indexOf('body{-webkit-user-select:none;user-select:none}');
  assert.ok(always > 0, 'selection is off on every device, not only touch screens');
  assert.ok(css.includes('input,textarea,[contenteditable]:not([contenteditable=false]){-webkit-user-select:text;user-select:text}'));
});

test('A dragged block copy can never stay stuck on screen', () => {
  const js = read('dist/puzzle-workspace.js');
  assert.ok(js.includes("querySelectorAll?.('.puzzle-ghost,.puzzle-snap-target').forEach(node => node.remove())"));
  assert.ok(js.includes('const makeVisual = (source, at = null, offset = null) => {\n  clearVisual();') || js.includes('const makeVisual = (source, at = null, offset = null) => {\r\n  clearVisual();') || /const makeVisual = \(source, at = null, offset = null\) => \{\s*clearVisual\(\);/.test(js));
});

test('Every world map fits a laptop window: the road stays between the top bar and the bottom', () => {
  const css = read('dist/adventure.css');
  assert.ok(css.includes('--h:calc(100svh - var(--map-bar))'));
  assert.ok(css.includes('--w:min(max(100vw,var(--h) * 1.5),var(--h) * var(--fit))'));
  for (const world of ['.mars-map{--road:', '.ice-map{--road:']) assert.ok(css.includes(world), world);
  for (const image of ['journey-map-blur.webp', 'mars-map-blur.webp', 'ice-map-blur.webp']) assert.ok(css.includes(image), image);
});
