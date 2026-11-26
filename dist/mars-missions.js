// World 2 (MUCİT / Inventor): fifteen Mars missions on the 8×8 board, harder
// than the Explorer's. Mission 1 is built block by block; mission 2 is the same
// road with the Repeat block (a Scratch-style C), which every later mission
// uses. Then the roads add crystals to collect, dead ends, and gates with keys.
//
// A route is read from the start: R3 = three tiles right (U up, D down, L left).
//   c  collect the crystal on this tile (the tile becomes a crystal)
//   k  a key lies on this tile (picked up by walking onto it)
//   x  this tile is a gate (it opens for KAŞİF once he has the key)
// The last tile of the route is the goal crystal. `decoys` are extra open
// tiles that lead nowhere, so the child has to count and choose.

const STEP = { U: [-1, 0], R: [0, 1], D: [1, 0], L: [0, -1] };
const MOVE = { U: 'up', R: 'right', D: 'down', L: 'left' };

export const MARS_MAZES = {
  1: { start: [3, 1], route: 'R5', loops: false, names: ['The Long Highway', 'Uzun Otoyol'] },
  2: { start: [3, 1], route: 'R5', names: ['Repeat It!', 'Tekrarla!'] },
  3: { start: [0, 4], route: 'D7', names: ['Down the Canyon', 'Kanyondan Aşağı'] },
  4: { start: [7, 0], route: 'U5 R6', names: ['Crater Corner', 'Krater Köşesi'] },
  5: { start: [6, 0], route: 'U4 R4 D4 R3', names: ['Over the Ridge', 'Tepenin Ötesi'] },
  6: { start: [1, 1], route: 'R5 D5 L5', decoys: [[1, 7], [7, 1]], names: ['U-Turn Valley', 'U Dönüşü Vadisi'] },
  // The zigzag's best answer repeats the whole pattern: Repeat 3 × (right, right, down, down), then right.
  7: { start: [0, 0], route: 'R2 D2 R2 D2 R2 D2 R1', reference: [{ type: 'repeat', count: 3, body: [{ type: 'right' }, { type: 'right' }, { type: 'down' }, { type: 'down' }] }, { type: 'right' }], names: ['Zigzag Dunes', 'Zikzak Kumullar'] },
  8: { start: [6, 1], route: 'R4 c U4 R2', names: ['The Red Crystal', 'Kırmızı Kristal'] },
  9: { start: [0, 7], route: 'L3 c D4 L3 c D2', names: ['Two Crystals', 'İki Kristal'] },
  10: { start: [7, 3], route: 'U6 R3', decoys: [[0, 3], [1, 2], [1, 1], [4, 4], [4, 5]], names: ['Wrong Turn?', 'Yanlış Dönüş?'] },
  11: { start: [4, 0], route: 'R2 U3 k D3 R3 x R2', names: ['The Locked Gate', 'Kilitli Kapı'] },
  12: { start: [0, 0], route: 'R7 D7 L7 U5 R5 D3', names: ['Spiral Base', 'Sarmal Üs'] },
  13: { start: [7, 0], route: 'R3 c U6 k D2 R3 x R1 U3', names: ['Key in the Crater', 'Kraterdeki Anahtar'] },
  14: { start: [0, 0], route: 'R7 D2 L7 c D2 R7 c D2 L7', names: ['Snake Road', 'Yılan Yolu'] },
  15: { start: [7, 0], route: 'U3 c R3 U3 k D3 R3 x R1 U4 c L3', names: ['Launch Pad', 'Fırlatma Rampası'] }
};

/**
 * The best program for a route: each straight part of three or more tiles is one
 * Repeat; shorter parts stay single blocks (a Repeat of two saves nothing).
 * A key or gate on a straight part does not split it.
 */
export function referenceFromRoute(route) {
  const runs = [];
  for (const token of route.split(' ')) {
    if (token === 'k' || token === 'x') continue;
    if (token === 'c') { runs.push({ collect: true }); continue; }
    const move = MOVE[token[0]], n = Number(token.slice(1));
    if (runs.at(-1)?.move === move) runs.at(-1).n += n; else runs.push({ move, n });
  }
  return runs.flatMap(run => run.collect ? [{ type: 'collect' }]
    : run.n >= 3 ? [{ type: 'repeat', count: run.n, body: [{ type: run.move }] }]
    : Array.from({ length: run.n }, () => ({ type: run.move })));
}

/** Builds the 8×8 grid and the answer (one action per tile, plus collects) from a maze. */
export function buildMarsMaze(maze) {
  const grid = Array.from({ length: 8 }, () => Array(8).fill('#'));
  const mark = (row, col, tile) => {
    if (row < 0 || row > 7 || col < 0 || col > 7) throw new Error(`Route leaves the board at ${row},${col}`);
    if (!['S', 'C', 'K', 'D'].includes(grid[row][col])) grid[row][col] = tile;
  };
  let [row, col] = maze.start;
  grid[row][col] = 'S';
  const solution = [];
  for (const token of maze.route.split(' ')) {
    if (token === 'c') { grid[row][col] = 'C'; solution.push({ type: 'collect' }); continue; }
    if (token === 'k') { grid[row][col] = 'K'; continue; }
    if (token === 'x') { grid[row][col] = 'D'; continue; }
    const [dr, dc] = STEP[token[0]];
    for (let n = 0; n < Number(token.slice(1)); n++) {
      row += dr; col += dc;
      mark(row, col, '.');
      solution.push({ type: MOVE[token[0]] });
    }
  }
  grid[row][col] = 'E';
  for (const [r, c] of maze.decoys || []) if (grid[r][c] === '#') grid[r][c] = '.';
  return { grid: grid.map(line => line.join('')), solution };
}

const TIPS = {
  1: ['Welcome to Mars! Put one block under Start for every tile to the crystal.', 'Mars’a hoş geldin! Kristale kadar her kare için Başla’nın altına bir blok koy.'],
  2: ['Same road! Now put one block inside Repeat and tap + until it is enough.', 'Aynı yol! Şimdi Tekrarla’nın içine bir blok koy ve yetene kadar +’ya dokun.'],
  3: ['Count the tiles to the crystal, then let Repeat do the work!', 'Kristale kadar kareleri say, sonra işi Tekrarla yapsın!'],
  4: ['The road turns now. Use one Repeat for each straight part.', 'Yol şimdi dönüyor. Her düz parça için bir Tekrarla kullan.'],
  5: ['Over the ridge and back again! How many straight parts can you see?', 'Tepeyi aşıp geri in! Kaç düz parça görüyorsun?'],
  6: ['This valley turns twice, and some sand leads nowhere. Count carefully before you build.', 'Bu vadi iki kez dönüyor ve bazı kumlar bir yere çıkmıyor. Kodlamadan önce dikkatlice say.'],
  7: ['Zigzag dunes! The same moves repeat. Can you spot the pattern?', 'Zikzak kumullar! Aynı hareketler tekrar ediyor. Deseni görebiliyor musun?'],
  8: ['A red crystal on the road! Stop on it, use the Collect block, then reach the goal.', 'Yolda kırmızı bir kristal! Üstünde dur, Topla bloğunu kullan, sonra hedefe ulaş.'],
  9: ['Two crystals this time. Collect both of them before the goal!', 'Bu sefer iki kristal var. Hedeften önce ikisini de topla!'],
  10: ['Careful, some roads lead nowhere. Find the one that really reaches the goal.', 'Dikkat, bazı yollar bir yere çıkmıyor. Hedefe gerçekten ulaşanı bul.'],
  11: ['A locked gate! Find the key first. You can walk back the way you came.', 'Kilitli bir kapı! Önce anahtarı bul. Geldiğin yoldan geri dönebilirsin.'],
  12: ['The base is a spiral. Big numbers this time, so count every side!', 'Üs bir sarmal. Bu sefer sayılar büyük, her kenarı say!'],
  13: ['A crystal, a key and a gate. Plan the order before you start.', 'Bir kristal, bir anahtar ve bir kapı. Başlamadan önce sırayı planla.'],
  14: ['Snake Road is very long, and crystals are hiding at the bends!', 'Yılan Yolu çok uzun ve kıvrımlarda kristaller saklanıyor!'],
  15: ['The launch pad! Collect the crystals, open the gate and reach the rocket.', 'Fırlatma rampası! Kristalleri topla, kapıyı aç ve rokete ulaş.']
};

/** KAŞİF's tip for a Mars mission: what to look for, never the answer. */
export const marsTip = (id, lang = 'en') => TIPS[id]?.[lang === 'tr' ? 1 : 0] || '';

/** A complete Mars mission, built on top of the base level's id. */
export function marsMission(baseLevel) {
  const maze = MARS_MAZES[baseLevel.id];
  if (!maze) return null;
  const { grid, solution } = buildMarsMaze(maze);
  return {
    ...baseLevel,
    names: maze.names,
    world: Math.ceil(baseLevel.id / 5),
    grid,
    heading: solution.find(action => action.type !== 'collect')?.type || 'right',
    robotRelative: false,
    allowTurns: false,
    curriculum: 1,
    energy: null,
    crystals: [],
    requiredItems: [],
    objective: [TIPS[baseLevel.id][0], TIPS[baseLevel.id][1]],
    hint: ['', ''],
    solution,
    target: solution.length,
    // Mission 1 is built one block per tile; from mission 2 the Repeat block is in the palette.
    loops: maze.loops !== false,
    referenceProgram: maze.loops === false ? null : (maze.reference || referenceFromRoute(maze.route)),
    theme: 'mars'
  };
}
