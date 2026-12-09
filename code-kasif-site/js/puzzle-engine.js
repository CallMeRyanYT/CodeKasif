/* Code KAŞİF website — mini puzzle rules.
   A pure, deterministic engine: it takes a level and a list of blocks and
   returns the list of things that happen. The playground animates that list.
   Rules follow the real game: a crystal needs an explicit Collect block,
   each successful move costs one energy, a battery refills once per run,
   and arriving on the last unit of energy is valid. */
(function (root) {
  'use strict';
  var CK = root.CK = root.CK || {};

  var DELTA = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
  var SIZE = 5;
  var MAX_BLOCKS = 12;

  var LEVELS = [
    {
      id: 'easy', start: [2, 0], pad: [2, 4],
      rocks: [[2, 2]], crystals: [[1, 2]], battery: null, energy: null,
      target: 7,
      solution: ['right', 'up', 'right', 'collect', 'right', 'down', 'right']
    },
    {
      id: 'challenge', start: [4, 0], pad: [0, 4],
      rocks: [[3, 0], [4, 2], [1, 4], [0, 1]], crystals: [[1, 3]], battery: [2, 2], energy: 4,
      target: 9,
      solution: ['right', 'up', 'up', 'right', 'right', 'up', 'collect', 'up', 'right']
    }
  ];

  function same(a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1]; }
  function indexOfCell(list, cell) {
    for (var i = 0; i < list.length; i++) if (same(list[i], cell)) return i;
    return -1;
  }

  /** Stars: 1 reach the pad, 2 also every crystal, 3 also within the block target. */
  function starsFor(level, collectedCount, used) {
    var all = collectedCount >= level.crystals.length;
    if (!all) return 1;
    return used <= level.target ? 3 : 2;
  }

  function simulate(level, program) {
    var pos = level.start.slice();
    var energy = level.energy;
    var batteryUsed = false;
    var collected = [];
    var events = [];
    var status = 'incomplete', stars = 0, used = 0;

    for (var i = 0; i < program.length; i++) {
      var type = program[i];
      used = i + 1;

      if (type === 'collect') {
        var ci = indexOfCell(level.crystals, pos);
        if (ci >= 0 && collected.indexOf(ci) < 0) {
          collected.push(ci);
          events.push({ i: i, type: 'collect', crystal: ci, pos: pos.slice() });
        } else {
          events.push({ i: i, type: 'collectMiss', pos: pos.slice() });
        }
        continue;
      }

      var d = DELTA[type];
      if (!d) continue;
      if (energy !== null && energy <= 0) {
        events.push({ i: i, type: 'noEnergy', dir: type, pos: pos.slice() });
        status = 'energy';
        break;
      }
      var next = [pos[0] + d[0], pos[1] + d[1]];
      var outside = next[0] < 0 || next[1] < 0 || next[0] >= SIZE || next[1] >= SIZE;
      if (outside || indexOfCell(level.rocks, next) >= 0) {
        events.push({ i: i, type: 'bump', dir: type, why: outside ? 'wall' : 'rock', pos: pos.slice() });
        status = 'bump';
        break;
      }
      pos = next;
      if (energy !== null) energy -= 1;
      events.push({ i: i, type: 'move', dir: type, pos: pos.slice(), energy: energy });

      if (level.battery && !batteryUsed && same(pos, level.battery)) {
        batteryUsed = true;
        energy = level.energy;
        events.push({ i: i, type: 'battery', pos: pos.slice(), energy: energy });
      }
      if (same(pos, level.pad)) {
        stars = starsFor(level, collected.length, used);
        status = 'win';
        events.push({ i: i, type: 'win', stars: stars, used: used, pos: pos.slice() });
        break;
      }
    }
    if (status === 'incomplete') events.push({ i: program.length, type: 'incomplete', pos: pos.slice() });

    return {
      events: events,
      status: status,
      stars: stars,
      used: used,
      crystals: collected.length,
      pos: pos,
      energy: energy
    };
  }

  /** Cells visited by a program, for the hint trail. */
  function trail(level, program) {
    var out = [];
    simulate(level, program).events.forEach(function (e) { if (e.type === 'move') out.push(e.pos); });
    return out;
  }

  CK.puzzle = { SIZE: SIZE, MAX_BLOCKS: MAX_BLOCKS, DELTA: DELTA, LEVELS: LEVELS, simulate: simulate, trail: trail, starsFor: starsFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = CK.puzzle;
})(typeof window !== 'undefined' ? window : globalThis);
