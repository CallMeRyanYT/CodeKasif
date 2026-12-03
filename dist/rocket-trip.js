import { localize, localizePair } from './i18n.js';
// The rocket trip between worlds. When every crystal of a world is collected,
// KAŞİF walks into the KEŞFET-1 rocket on the map, it counts down and lifts off,
// flies through space past the old planet towards the new one, and lands on the
// next world's map, where KAŞİF hops out. Earth → Mars, then Mars → Neptune.
//
// Everything is drawn here (an SVG rocket, CSS planets and stars), so it needs no
// new pictures. Only transform and opacity move, for the classroom tablets.

export const TRIP_PLANETS = ['earth', 'mars', 'neptune'];
const MAPS = ['/assets/journey-map.webp', '/assets/mars-map.webp', '/assets/ice-map.webp'];

// When each part starts (ms). Short enough to watch every time, never boring.
export const TRIP_TIMELINE = { board: 0, countdown: 3600, liftoff: 6600, space: 8800, land: 15200, arrive: 18000, end: 21500 };

const ROCKET = `<svg class="trip-rocket-art" viewBox="0 0 100 200" aria-hidden="true">
<defs><linearGradient id="trip-rocket-body" x1="0" x2="1"><stop offset="0" stop-color="#c3cde2"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#93a2c0"/></linearGradient></defs>
<path d="M20 118 4 160v20l16-12Z" fill="#ff6b3d" stroke="#2b3654" stroke-width="3" stroke-linejoin="round"/>
<path d="M80 118 96 160v20l-16-12Z" fill="#ff6b3d" stroke="#2b3654" stroke-width="3" stroke-linejoin="round"/>
<path d="M50 4C72 30 80 62 80 100v62H20v-62C20 62 28 30 50 4Z" fill="url(#trip-rocket-body)" stroke="#2b3654" stroke-width="3"/>
<path d="M50 4c12 14 19 28 23 42H27C31 32 38 18 50 4Z" fill="#ff6b3d" stroke="#2b3654" stroke-width="3" stroke-linejoin="round"/>
<circle cx="50" cy="84" r="15" fill="#27dfff" stroke="#2b3654" stroke-width="4"/>
<circle cx="45" cy="79" r="5" fill="#fff" opacity=".75"/>
<text x="50" y="128" text-anchor="middle" font-size="11" font-weight="900" fill="#2b3654" font-family="Outfit,sans-serif">KEŞFET-1</text>
<path d="M44 140h12v38H44Z" fill="#ff6b3d" stroke="#2b3654" stroke-width="3" stroke-linejoin="round"/>
<rect x="31" y="160" width="38" height="12" rx="3" fill="#56627d" stroke="#2b3654" stroke-width="3"/>
</svg>`;

const label = (lang, en, tr) => localize(en, tr, lang);

/** The overlay's markup, for a trip from one world to the next. */
export function rocketTripMarkup({ from, to, lang }) {
  const name = [['Earth', 'Dünya'], ['Mars', 'Mars'], ['Neptune', 'Neptün']].map(pair => localizePair(pair, lang));
  return `<div class="rocket-trip trip-from-${TRIP_PLANETS[from]} trip-to-${TRIP_PLANETS[to]}" data-phase="board" role="dialog" aria-modal="true" aria-label="${name[from]} → ${name[to]}">
<div class="trip-scene trip-ground trip-ground-from" style="background-image:url('${MAPS[from]}')"></div>
<div class="trip-scene trip-space"><i class="trip-stars trip-stars-a"></i><i class="trip-stars trip-stars-b"></i><span class="trip-planet trip-planet-from planet-${TRIP_PLANETS[from]}"></span><span class="trip-planet trip-planet-to planet-${TRIP_PLANETS[to]}"></span></div>
<div class="trip-scene trip-ground trip-ground-to" style="background-image:url('${MAPS[to]}')"></div>
<div class="trip-rocket"><span class="trip-flame"></span>${ROCKET}<span class="trip-smoke"><i></i><i></i><i></i><i></i></span></div>
<img class="trip-robot" src="/assets/level-one-robot.webp" alt="" draggable="false">
<b class="trip-count" aria-live="assertive"></b>
<aside class="mission-companion trip-bubble" aria-live="polite"><div class="companion-bubble"><span class="companion-name">KAŞİF</span><p class="companion-tip"></p></div></aside>
<button type="button" class="trip-skip">${label(lang, 'Skip', 'Geç')} ›</button>
</div>`;
}

/**
 * Plays the trip over the page. `lines` = { board, space, land } voice entries
 * ({ text, src, … }); `say(entry)` speaks one, `stop()` silences KAŞİF.
 * Resolves when it ends or is skipped; the page underneath is already the new map.
 */
export function playRocketTrip({ from, to, lang = 'en', lines = {}, say = () => {}, stop = () => {}, doc = document }) {
  return new Promise(resolve => {
    doc.querySelector('.rocket-trip')?.remove();
    doc.body.insertAdjacentHTML('beforeend', rocketTripMarkup({ from, to, lang }));
    const root = doc.body.lastElementChild, tip = root.querySelector('.companion-tip'), count = root.querySelector('.trip-count');
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const phase = name => { root.dataset.phase = name; };
    const speak = entry => { if (!entry?.text) return; tip.textContent = entry.text; root.classList.add('is-talking'); say(entry); };
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      stop();
      root.classList.add('is-leaving');
      setTimeout(() => { root.remove(); resolve(); }, 450);
    };
    root.querySelector('.trip-skip').addEventListener('click', finish);
    root.addEventListener('keydown', e => { if (e.key === 'Escape') finish(); });
    root.querySelector('.trip-skip').focus({ preventScroll: true });

    const T = TRIP_TIMELINE;
    // KAŞİF walks to the rocket and climbs in.
    at(60, () => { root.classList.add('is-walking'); speak(lines.board); });
    at(2700, () => root.classList.add('is-boarded'));
    // Three, two, one…
    at(T.countdown, () => { phase('countdown'); root.classList.remove('is-talking'); count.textContent = '3'; });
    at(T.countdown + 1000, () => { count.textContent = '2'; });
    at(T.countdown + 2000, () => { count.textContent = '1'; });
    at(T.liftoff, () => { phase('liftoff'); count.textContent = label(lang, 'Liftoff!', 'Kalkış!'); });
    at(T.liftoff + 1300, () => { count.textContent = ''; });
    // Through space: the old planet falls behind, the new one grows.
    at(T.space, () => { phase('space'); speak(lines.space); });
    // Down onto the new world's map, and KAŞİF hops out.
    at(T.land, () => { phase('land'); root.classList.remove('is-talking'); });
    at(T.arrive, () => { phase('arrive'); speak(lines.land); });
    at(T.end, finish);
  });
}
