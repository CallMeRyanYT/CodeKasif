// Idle decoration (trees in the wind, bobbing crystals, the breathing robot)
// makes a tablet's WebView redraw the whole screen on every frame. That work
// competes with the child's taps and drags, so the loops rest while someone is
// touching the screen or KAŞİF is running a program, and come back once things
// have been quiet for a moment. The CSS that pauses them keys off the class.

export const QUIET_MS = 2500;
export const RESTING_CLASS = 'motion-resting';

const browserTimers = { set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) };

export function mountMotionBudget({ root = document.documentElement, target = globalThis, timers = browserTimers, quietMs = QUIET_MS } = {}) {
  let quiet = null, running = false;
  const update = () => {
    const resting = running || quiet !== null;
    if (root.classList.contains(RESTING_CLASS) !== resting) root.classList.toggle(RESTING_CLASS, resting);
  };
  const busy = () => {
    if (quiet !== null) timers.clear(quiet);
    quiet = timers.set(() => { quiet = null; update(); }, quietMs);
    update();
  };
  const drag = event => { if (event.buttons) busy(); };
  const options = { capture: true, passive: true };
  target.addEventListener('pointerdown', busy, options);
  target.addEventListener('pointermove', drag, options);
  target.addEventListener('keydown', busy, options);
  return {
    /** While a program runs, decoration rests; it stays resting a moment after. */
    setRunning(value) {
      if (running === Boolean(value)) return;
      running = Boolean(value);
      if (running) update(); else busy();
    },
    destroy() {
      target.removeEventListener('pointerdown', busy, options);
      target.removeEventListener('pointermove', drag, options);
      target.removeEventListener('keydown', busy, options);
      if (quiet !== null) timers.clear(quiet);
      quiet = null; running = false; update();
    },
  };
}
