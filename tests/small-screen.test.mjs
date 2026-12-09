import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isSmallScreen, smallScreenMarkup, updateSmallScreenNotice, MIN_SCREEN_SIDE } from '../dist/small-screen.js';

test('Phones are blocked; tablets and computers, in either orientation, are not', () => {
  for (const phone of [[375, 812], [812, 375], [430, 932], [932, 430], [360, 800], [412, 915]]) assert.equal(isSmallScreen({ width: phone[0], height: phone[1] }), true, `${phone}`);
  for (const big of [[768, 1024], [1024, 768], [800, 1280], [1280, 800], [1366, 768], [1920, 1080], [600, 960]]) assert.equal(isSmallScreen({ width: big[0], height: big[1] }), false, `${big}`);
  assert.equal(MIN_SCREEN_SIDE, 520);
  assert.equal(isSmallScreen(undefined), false, 'no screen information never blocks the game');
  assert.equal(isSmallScreen({ width: 0, height: 0 }), false);
});

test('A tiny window on a laptop is blocked too, but a tablet keyboard shrinking the window never is', () => {
  const laptop = { width: 1920, height: 1080 };
  const mouse = (innerWidth, innerHeight) => ({ innerWidth, innerHeight, matchMedia: query => ({ matches: query === '(pointer: fine)' }) });
  const touch = (innerWidth, innerHeight) => ({ innerWidth, innerHeight, matchMedia: () => ({ matches: false }) });
  assert.equal(isSmallScreen(laptop, mouse(500, 800)), true, 'narrow window');
  assert.equal(isSmallScreen(laptop, mouse(1200, 380)), true, 'short window');
  assert.equal(isSmallScreen(laptop, mouse(1280, 720)), false);
  assert.equal(isSmallScreen(laptop, mouse(600, 420)), false, 'the limits themselves are allowed');
  // An Honor tablet with the keyboard up: the window is short, the screen is not.
  assert.equal(isSmallScreen({ width: 1280, height: 800 }, touch(1280, 360)), false);
  assert.equal(isSmallScreen(laptop, { innerWidth: 300, innerHeight: 300, matchMedia: () => { throw new Error('old browser'); } }), false);
});

function fakeDocument() {
  const children = [];
  const body = { append: node => children.push(node) };
  const doc = {
    body, documentElement: { dataset: {} },
    getElementById: id => children.find(node => node.id === id) || null,
    createElement: () => {
      const node = { id: '', innerHTML: '', attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, remove() { children.splice(children.indexOf(node), 1); } };
      return node;
    }
  };
  return { doc, children };
}

test('The notice covers the game on a phone, follows the language, and goes away on a big screen', () => {
  const { doc, children } = fakeDocument();
  const english = (en) => en;
  assert.equal(updateSmallScreenNotice(doc, english, { width: 390, height: 844 }), true);
  assert.equal(doc.documentElement.dataset.smallScreen, 'true');
  assert.equal(children.length, 1);
  assert.equal(children[0].attributes.role, 'alert');
  assert.match(children[0].innerHTML, /Please use a bigger screen/);
  updateSmallScreenNotice(doc, (en, tr) => tr, { width: 390, height: 844 });
  assert.equal(children.length, 1, 'never a second copy');
  assert.match(children[0].innerHTML, /Lütfen daha büyük bir ekran kullan/);
  assert.equal(updateSmallScreenNotice(doc, english, { width: 1280, height: 800 }), false);
  assert.equal(children.length, 0);
  assert.equal(doc.documentElement.dataset.smallScreen, 'false');
});

test('The page hides the game while the notice shows, and the app checks on every render and resize', () => {
  const css = readFileSync(new URL('../dist/small-screen.css', import.meta.url), 'utf8');
  assert.ok(css.includes('html[data-small-screen=true] #app{display:none!important}'));
  assert.ok(readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8').includes('href="/small-screen.css"'));
  const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes('  updateSmallScreenNotice(document, text);'));
  assert.ok(app.includes("addEventListener('resize', () => updateSmallScreenNotice(document, text));"));
  assert.match(smallScreenMarkup(en => en), /tablets and computers/);
});
