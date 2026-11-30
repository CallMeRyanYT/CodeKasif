import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../dist/engine.js';
import { chapterMission } from '../dist/opening-missions.js';
import { routePreview, routePreviewSvg } from '../dist/route-preview.js';

const blocks = (...types) => types.map(type => ({ type }));
const centre = (row, col) => [col * 12.5 + 6.25, row * 12.5 + 6.25];

test('The route preview follows turns: a turn is a block, but not a tile', () => {
  const mars = chapterMission(LEVELS[2], 1); // mission 3: KAŞİF faces right, the road goes up then right
  const preview = routePreview(mars, blocks('turnLeft', 'forward', 'forward', 'turnRight', 'forward'));
  assert.deepEqual(preview.points, [[5, 2], [4, 2], [3, 2], [3, 3]]);
  assert.deepEqual(preview.turns.map(turn => [turn.row, turn.col, turn.type]), [[5, 2, 'turnLeft'], [3, 2, 'turnRight']]);
  assert.equal(preview.end.kind, 'stop');
  const svg = routePreviewSvg(preview, centre, 12.5);
  assert.equal((svg.match(/class="route-turn/g) || []).length, 2);
  assert.equal((svg.match(/class="route-chevron"/g) || []).length, 3);
  assert.match(svg, /route-path[\s\S]*route-marks/, 'the line sits under KAŞİF, the badges above');
});

test('A bump is marked where KAŞİF would hit, and turning round shows two badges', () => {
  const mars = chapterMission(LEVELS[2], 1);
  const bump = routePreview(mars, blocks('forward'));
  assert.deepEqual(bump.end, { kind: 'bump', row: 5, col: 2, heading: 'right' });
  assert.match(routePreviewSvg(bump, centre, 12.5), /route-bump/);
  const round = routePreview(mars, blocks('turnRight', 'turnRight'));
  assert.deepEqual(round.turns.map(turn => turn.index), [0, 1], 'side by side on the same tile');
  const explorer = chapterMission(LEVELS[0], 0);
  assert.equal(routePreview(explorer, explorer.solution).end.kind, 'goal');
});
