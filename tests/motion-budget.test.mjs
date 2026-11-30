import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountMotionBudget, RESTING_CLASS, QUIET_MS } from '../dist/motion-budget.js';

function fakePage() {
  const classes = new Set();
  const root = { classList: { contains: c => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } };
  const listeners = {};
  const target = { addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener: type => { delete listeners[type]; } };
  let now = 0, next = 1; const pending = new Map();
  const timers = { set: (fn, ms) => { pending.set(next, { fn, at: now + ms }); return next++; }, clear: id => pending.delete(id) };
  const advance = ms => { now += ms; for (const [id, t] of [...pending]) if (t.at <= now) { pending.delete(id); t.fn(); } };
  return { resting: () => classes.has(RESTING_CLASS), fire: (type, event = {}) => listeners[type]?.(event), listeners, root, target, timers, advance };
}

test('Idle decoration rests while a child touches the screen, then comes back', () => {
  const page = fakePage();
  mountMotionBudget(page);
  assert.equal(page.resting(), false);
  page.fire('pointerdown');
  assert.equal(page.resting(), true);
  page.advance(QUIET_MS - 100);
  // Still dragging a block: a move with a button held keeps it resting.
  page.fire('pointermove', { buttons: 1 });
  page.advance(200);
  assert.equal(page.resting(), true);
  // A hover without a press does not count.
  page.fire('pointermove', { buttons: 0 });
  page.advance(QUIET_MS);
  assert.equal(page.resting(), false);
});

test('Decoration rests for the whole program run and a moment after', () => {
  const page = fakePage();
  const budget = mountMotionBudget(page);
  budget.setRunning(true);
  page.advance(QUIET_MS * 10);
  assert.equal(page.resting(), true);
  budget.setRunning(false);
  assert.equal(page.resting(), true);
  page.advance(QUIET_MS);
  assert.equal(page.resting(), false);
  budget.destroy();
  assert.deepEqual(Object.keys(page.listeners), []);
});

test('Only looping decoration is paused, never reactions like dizzy, hops or crystal pickup', () => {
  const css = readFileSync(new URL('../dist/classroom2d.css', import.meta.url), 'utf8');
  const rule = css.split('\n').find(line => line.includes(`.${RESTING_CLASS}`));
  assert.ok(rule, 'a pause rule exists');
  assert.match(rule, /animation-play-state:paused/);
  for (const loop of ['.prop-tree', '.classroom-crystal-art', '.talking-robot-body']) assert.ok(rule.includes(loop), loop);
  for (const reaction of ['is-collecting', 'dizzy', 'tr-hop']) assert.ok(!rule.replace(/:not\([^)]*\)/g, '').includes(reaction), reaction);
});
