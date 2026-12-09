// Living effects on the three world maps: waterfall mist, river glints and
// butterflies on Earth; dust devils and blowing red dust on Mars; swirling mist,
// snow and an aurora on Neptune. Everything is a small CSS layer that only moves
// (transform) or fades (opacity), so the tablet's graphics chip animates it without
// repainting the map. Places are percentages of the 1536×1024 paintings; sizes and
// travel use cqw (the map's width), so effects scale with the map.
// map-fx.css holds the looks and timing; it is switched off with scenery motion.

/** Earth (journey-map.webp). */
export const EARTH_FX = {
  // Mist boils up where each waterfall lands or drops into the clouds: [x, y, size].
  mist: [[43.3, 29.5, 4.5], [57.6, 20.5, 2.6], [83, 79, 8], [86.5, 82, 6], [58.8, 88, 7], [61.5, 91, 5.5]],
  // Spray at the lip of each fall.
  spray: [[42.5, 19.5, 2.4], [80.5, 51, 3.2], [87, 53, 2.4], [56.5, 65.5, 3], [61, 66.5, 2.2]],
  // Sun glints dancing on the rivers.
  glints: [[46, 31.5], [52, 34], [58.5, 36.5], [63, 38], [67.5, 40.5], [70.5, 42.5], [74.5, 46], [79, 48], [44, 55.5], [49, 58], [54, 60.5], [58, 62]],
  // Butterflies over the meadows: [x, y, species] (0 monarch, 1 blue, 2 lemon, 3 rose:
  // the rows of assets/fx/butterfly.png).
  butterflies: [[22, 44, 0], [30, 64, 3], [72, 55, 1], [12, 37, 2], [66, 30, 0]],
  // Pollen floating up from the grass.
  pollen: [[18, 50], [26, 47], [35, 58], [40, 66], [64, 56], [70, 60], [14, 61], [48, 49]],
  // Blinking lights: the lab dish, the radio mast and the launch tower.
  lights: [[10.6, 11.5, '#ff4d4d'], [84.6, 12.5, '#ffb347'], [92.6, 4.5, '#ff4d4d']]
};

/** Mars (mars-map.webp). Dust is drawn from real textures (scripts/make-fx-textures.mjs). */
export const MARS_FX = {
  // Dust devils crossing the open desert: [x, foot y, width (cqw), travel (cqw), seconds, delay].
  devils: [[38, 62, 6.2, 16, 28, -4], [66, 78, 7.4, -18, 34, -19], [57, 42, 4.6, 10, 24, -12]],
  // Sheets of dust combed along by the wind, right to left: [y, length (cqw), seconds, delay].
  ribbons: [[38, 38, 14, 0], [52, 46, 17, -6], [64, 40, 15, -10], [74, 50, 19, -3]],
  // Dust kicked up now and then on the plain: [x, y, width (cqw), seconds, delay].
  puffs: [[48, 55, 7, 9, -2], [30, 66, 6, 11, -7], [74, 50, 6.5, 10, -4], [58, 82, 7.5, 12, -9]],
  // Stars in the sky above the bases.
  stars: [[4, 3], [12, 8], [19, 2.5], [27, 6], [44, 2], [52, 7.5], [58, 3], [62, 9], [86, 2.5], [94, 6], [98, 2], [33, 4]],
  // The painted lamps, found by their bright cyan: the walkway lamp, the orb by the
  // top-left domes, and the rover's head light.
  lights: [[37.5, 92.6, '#6ff4ff'], [10.2, 15.4, '#7ff7ff'], [86.7, 76.2, '#ff6a3c']]
};

/** Neptune (ice-map.webp). */
export const NEPTUNE_FX = {
  // Rings of mist turning slowly around: [x, y, size, seconds, direction].
  swirls: [[34, 72, 40, 70, 1], [78, 94, 40, 90, -1], [8, 90, 30, 80, 1], [94, 40, 24, 75, -1]],
  // Cold steam lifting off the frozen lake.
  steam: [[24, 66, 6], [33, 72, 7], [42, 64, 6], [50, 71, 5.5], [29, 78, 5]],
  // Crystals, domes and the orb glowing.
  glows: [[6, 54, 9, '#7ff7ff'], [53, 41, 8, '#7ff7ff'], [82.4, 55, 9, '#7ff7ff'], [81.7, 14, 9, '#9ffbff'], [20.2, 32, 8, '#7fd8ff'], [30.6, 22.5, 6, '#7fd8ff'], [7.2, 75.5, 9, '#7fd8ff']],
  // Glints on the ice.
  glints: [[24, 64], [31, 68], [36, 62], [44, 66], [40, 75], [48, 70], [27, 74], [52, 64]],
  stars: [[3, 4], [10, 9], [17, 3], [24, 12], [31, 5], [66, 6], [70, 13], [74, 3], [93, 8], [97, 18], [88, 25], [36, 15]]
};

/** Every picture a map shows: decoded in idle time on the world picker (app.js). */
export const MAP_PICTURES = ['/assets/journey-map.webp', '/assets/mars-map.webp', '/assets/ice-map.webp',
  '/assets/journey-map-blur.webp', '/assets/mars-map-blur.webp', '/assets/ice-map-blur.webp',
  ...['mars-dust-devil', 'mars-dust-ribbon', 'mars-dust-puff', 'mars-haze', 'butterfly', 'mist-puff', 'sparkle', 'snow-near', 'snow-far', 'aurora', 'sunbeam'].map(name => `/assets/fx/${name}.png`)];

const style = vars => Object.entries(vars).map(([k, v]) => `--${k}:${v}`).join(';');
const el = (cls, vars, inner = '') => `<i class="${cls}" style="${style(vars)}">${inner}</i>`;
// Each effect gets its own rhythm from its index, so nothing pulses in step.
const beat = (i, base, spread = 1.7) => +(base + ((i * 37) % 10) / 10 * spread).toFixed(2);
const lag = (i, period) => -(((i * 53) % 17) / 17 * period).toFixed(2);

function earth() {
  const f = EARTH_FX;
  return [
    el('fx-rays', {}, '<b></b><b></b><b></b>'),
    ...f.mist.map(([x, y, s], i) => el('fx-mist', { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, d: `${beat(i, 3.2)}s`, dl: `${lag(i, 3.2)}s` })),
    ...f.mist.map(([x, y, s], i) => el('fx-mist', { x: `${x + 1}%`, y: `${y - 1}%`, s: `${s * .8}cqw`, d: `${beat(i + 5, 3.6)}s`, dl: `${lag(i + 9, 3.6) - 1.4}s` })),
    ...f.spray.map(([x, y, s], i) => el('fx-spray', { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, d: `${beat(i, 1.6, .8)}s`, dl: `${lag(i, 1.6)}s` })),
    ...f.glints.map(([x, y], i) => el('fx-glint', { x: `${x}%`, y: `${y}%`, d: `${beat(i, 2.4, 2.2)}s`, dl: `${lag(i, 3)}s` })),
    ...f.pollen.map(([x, y], i) => el('fx-mote fx-pollen', { x: `${x}%`, y: `${y}%`, d: `${beat(i, 9, 5)}s`, dl: `${lag(i, 12)}s` })),
    ...f.butterflies.map(([x, y, kind], i) => el(`fx-fly fx-fly-${i % 2 ? 'b' : 'a'}`, { x: `${x}%`, y: `${y}%`, row: `${(kind * 100 / 3).toFixed(2)}%`, d: `${beat(i, 16, 6)}s`, dl: `${lag(i, 16)}s` }, '<b></b>')),
    ...f.lights.map(([x, y, c], i) => el('fx-light', { x: `${x}%`, y: `${y}%`, c, d: `${beat(i, 1.8, 1)}s`, dl: `${lag(i, 2)}s` }))
  ].join('');
}

function mars() {
  const f = MARS_FX;
  return [
    ...f.stars.map(([x, y], i) => el('fx-star', { x: `${x}%`, y: `${y}%`, d: `${beat(i, 2.2, 2.5)}s`, dl: `${lag(i, 4)}s` })),
    el('fx-shoot', { x: '30%', y: '4%', d: '13s', dl: '-3s' }),
    ...f.lights.map(([x, y, c], i) => el('fx-light', { x: `${x}%`, y: `${y}%`, c, d: `${beat(i, 1.8, 1.2)}s`, dl: `${lag(i, 2)}s` })),
    ...f.ribbons.map(([y, len, d, dl]) => el('fx-ribbon', { y: `${y}%`, s: `${len}cqw`, d: `${d}s`, dl: `${dl}s` })),
    ...f.puffs.map(([x, y, s, d, dl]) => el('fx-kick', { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, d: `${d}s`, dl: `${dl}s` })),
    // A devil: its kicked-up foot (s) behind the spinning column (b).
    ...f.devils.map(([x, y, s, run, d, dl]) => el('fx-devil', { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, run: `${run}cqw`, d: `${d}s`, dl: `${dl}s` }, '<s></s><b></b>'))
  ].join('');
}

function neptune() {
  const f = NEPTUNE_FX;
  return [
    ...f.stars.map(([x, y], i) => el('fx-star', { x: `${x}%`, y: `${y}%`, d: `${beat(i, 2.4, 2.5)}s`, dl: `${lag(i, 4)}s` })),
    el('fx-aurora', { x: '0%', y: '-2%', w: '38%', h: '22%', d: '11s', dl: '-4s' }, '<b></b><b></b>'),
    ...f.glows.map(([x, y, s, c], i) => el('fx-glow', { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, c, d: `${beat(i, 3.6, 2)}s`, dl: `${lag(i, 3)}s` })),
    ...f.glints.map(([x, y], i) => el('fx-glint fx-ice', { x: `${x}%`, y: `${y}%`, d: `${beat(i, 2.6, 2.4)}s`, dl: `${lag(i, 3)}s` })),
    ...f.steam.map(([x, y, s], i) => el('fx-mist fx-steam', { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, d: `${beat(i, 5, 2)}s`, dl: `${lag(i, 5)}s` })),
    ...f.swirls.map(([x, y, s, d, dir]) => el(`fx-swirl${dir < 0 ? ' fx-swirl-back' : ''}`, { x: `${x}%`, y: `${y}%`, s: `${s}cqw`, d: `${d}s` }, '<b><s></s><s></s><s></s><s></s></b>')),
    '<i class="fx-snow fx-snow-a"></i><i class="fx-snow fx-snow-b"></i>'
  ].join('');
}

/** The effects layer for one world's map (0 Earth, 1 Mars, 2 Neptune). */
export function mapFxMarkup(chapter) {
  const name = ['earth', 'mars', 'neptune'][chapter];
  if (!name) return '';
  return `<div class="map-fx fx-${name}" aria-hidden="true">${[earth, mars, neptune][chapter]()}</div>`;
}
