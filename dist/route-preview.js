// Route preview for each world's first mission: while the child builds, a line
// shows where KAŞİF will drive, small chevrons show which way, a badge marks
// every turn, and a red ✖ marks where he would bump. It reads the real engine,
// so it is always right about turns (a turn is a block, but no tile).

import { initialState, step } from './engine.js';

const VECTOR = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };

/** The tiles KAŞİF drives through, where he turns, and how the run ends. */
export function routePreview(level, actions) {
  let state = initialState(level);
  const points = [[state.row, state.col]], turns = [];
  let end = null;
  for (const action of actions) {
    const before = state;
    state = step(level, state, action.type);
    if (state.error) {
      const heading = VECTOR[action.type] ? action.type : before.heading;
      end = { kind: 'bump', row: before.row, col: before.col, heading };
      break;
    }
    if (state.event === 'turn') {
      const here = turns.filter(turn => turn.row === state.row && turn.col === state.col).length;
      turns.push({ row: state.row, col: state.col, type: action.type, index: here });
    } else if (state.row !== before.row || state.col !== before.col) points.push([state.row, state.col]);
    if (state.won) { end = { kind: 'goal', row: state.row, col: state.col }; break; }
  }
  if (!end) end = { kind: 'stop', row: state.row, col: state.col };
  return { points, turns, end };
}

// The same pictures as the green Turn left / Turn right blocks (24×24 icons).
const TURN_ICON = { turnLeft: 'M19 5h-8a6 6 0 0 0-6 6v8m0 0 4-4m-4 4-4-4', turnRight: 'M5 5h8a6 6 0 0 1 6 6v8m0 0-4-4m4 4 4-4' };

/**
 * SVG markup in a 0–100 box over the board. `centre(row, col)` gives a tile's
 * centre in that box and `size` a tile's width, both in the same units.
 */
export function routePreviewSvg(preview, centre, size) {
  const pts = preview.points.map(([row, col]) => centre(row, col));
  const line = pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const chevrons = pts.slice(1).map(([x, y], i) => {
    const [px, py] = pts[i], angle = Math.atan2(y - py, x - px) * 180 / Math.PI;
    return `<path class="route-chevron" d="M-1.3-1.6 .9 0-1.3 1.6" transform="translate(${((x + px) / 2).toFixed(2)} ${((y + py) / 2).toFixed(2)}) rotate(${angle.toFixed(0)})"/>`;
  }).join('');
  // Turn badges sit in the tile's bottom corner (KAŞİF's face stays visible),
  // side by side when he turns twice.
  const turns = preview.turns.map(turn => {
    const [x, y] = centre(turn.row, turn.col), bx = x + size * .32 - turn.index * size * .52, by = y + size * .3;
    return `<g class="route-turn ${turn.type}" transform="translate(${bx.toFixed(2)} ${by.toFixed(2)})"><circle r="${(size * .25).toFixed(2)}"/><path d="${TURN_ICON[turn.type]}" transform="scale(${(size * .3 / 24).toFixed(4)}) translate(-12 -12)"/></g>`;
  }).join('');
  let end = '';
  if (preview.end.kind === 'bump') {
    const [x, y] = centre(preview.end.row, preview.end.col), [dr, dc] = VECTOR[preview.end.heading] || [0, 0];
    end = `<g class="route-bump" transform="translate(${(x + dc * size * .5).toFixed(2)} ${(y + dr * size * .5).toFixed(2)})"><circle r="${(size * .2).toFixed(2)}"/><path d="M-1-1 1 1M1-1-1 1" transform="scale(${(size * .07).toFixed(3)})"/></g>`;
  } else if (preview.end.kind === 'stop' && pts.length > 1) {
    const [x, y] = pts.at(-1);
    end = `<circle class="route-stop" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(size * .16).toFixed(2)}"/>`;
  }
  const path = pts.length > 1 ? `<polyline class="route-shadow" points="${line}"/><polyline class="route-line" points="${line}"/>${chevrons}` : '';
  // Two layers: the line runs under KAŞİF, the turn and bump badges sit above him.
  const layer = (name, content) => `<svg class="route-preview ${name}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${content}</svg>`;
  return layer('route-path', path) + layer('route-marks', turns + end);
}
