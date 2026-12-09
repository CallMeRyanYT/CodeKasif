import { localizePair } from './i18n.js';
// World 2 (MUCİT / Inventor): fifteen Mars missions on the 8×8 board. Like
// Code.org Course 2's "Maze: Sequence", KAŞİF has a facing direction and the
// only blocks are Forward, Turn left and Turn right; there is no Repeat (that is
// world 3's lesson). Missions 1–2 only go forward (Code.org's first puzzles),
// mission 3 is a tutorial that teaches turning; 4–14 follow the lesson's maze
// ideas: corners, turning while facing you, turning round, U-turns, staircases,
// dead ends and a spiral.
// Mission 15 is a quiz like Code.org's "multiple choice": which block set is right?
//
// A route is read from the start: R3 = three tiles right (U up, D down, L left).
// `heading` is the way KAŞİF faces at the start. The last tile is the goal
// crystal. `decoys` are extra open tiles that lead nowhere.

import { ROTATE_BLOCKS, turnsBetween, buildRotateMaze } from './rotate-mazes.js';
export { turnsBetween };
export const MARS_BLOCKS = ROTATE_BLOCKS;
export const buildMarsMaze = buildRotateMaze;

const F = { type: 'forward' }, TL = { type: 'turnLeft' }, TR = { type: 'turnRight' };
const blocks = text => text.split(' ').map(code => ({ F, L: TL, R: TR })[code]);

export const MARS_MAZES = {
  // Code.org's first two maze puzzles: straight ahead, then straight down.
  1: { start: [3, 2], heading: 'right', route: 'R2', names: ['First Steps', 'İlk Adımlar'] },
  2: { start: [1, 3], heading: 'down', route: 'D3', names: ['Down the Canyon', 'Kanyondan Aşağı'] },
  // Mission 3 introduces turning (a guided tutorial).
  3: { start: [5, 2], heading: 'right', route: 'U2 R3', names: ['First Turn', 'İlk Dönüş'] },
  4: { start: [6, 1], heading: 'right', route: 'R3 U3', names: ['Canyon Corner', 'Kanyon Köşesi'] },
  // KAŞİF faces the child: his right is the child's left.
  5: { start: [1, 6], heading: 'down', route: 'D3 L3', names: ['Robot’s Right', 'Robotun Sağı'] },
  6: { start: [6, 1], heading: 'right', route: 'R2 U2 R2', names: ['Over the Ridge', 'Tepenin Ötesi'] },
  // He starts looking away from the road and has to turn all the way round.
  7: { start: [4, 3], heading: 'left', route: 'R3 U2', names: ['About Turn', 'Geri Dönüş'] },
  8: { start: [2, 1], heading: 'right', route: 'R3 D2 L3', names: ['U-Turn Valley', 'U Dönüşü Vadisi'] },
  9: { start: [7, 3], heading: 'up', route: 'U5 R2', decoys: [[1, 3], [2, 2], [5, 4], [5, 5]], names: ['Wrong Turn?', 'Yanlış Dönüş?'] },
  10: { start: [1, 1], heading: 'right', route: 'R1 D1 R1 D1 R1 D1 R1', names: ['Crater Stairs', 'Krater Merdiveni'] },
  11: { start: [7, 0], heading: 'up', route: 'U2 R2 U2 R2 U1', names: ['Big Steps', 'Büyük Basamaklar'] },
  12: { start: [7, 0], heading: 'right', route: 'R2 U3 R3 U2', decoys: [[7, 3], [3, 2], [2, 2], [4, 6], [1, 5]], names: ['Dead Ends', 'Çıkmaz Yollar'] },
  13: { start: [7, 1], heading: 'up', route: 'U2 R3 D2 R2 U4', names: ['Zigzag Ridge', 'Zikzak Sırt'] },
  14: { start: [1, 1], heading: 'right', route: 'R5 D4 L5 U2 R2', names: ['Spiral Base', 'Sarmal Üs'] },
  // The finale is a quiz: read four block sets and choose the one that works.
  15: { start: [6, 2], heading: 'up', route: 'U3 R3 U2', names: ['Launch Pad', 'Fırlatma Rampası'],
    quiz: { answer: 1, options: [blocks('F F R F F F L F F F'), blocks('F F F R F F F L F F'), blocks('F F F R F F F R F F'), blocks('F F F L F F F R F F')] } }
};

const TIPS = {
  1: ['KAŞİF is already facing the crystal. How many Forward blocks will get him there?', 'KAŞİF zaten kristale bakıyor. Oraya kaç İlerle bloğu götürür?'],
  2: ['See which way KAŞİF is looking? Count the tiles to the crystal, then go forward!', 'KAŞİF’in nereye baktığını görüyor musun? Kristale kadar kareleri say, sonra ilerle!'],
  3: ['KAŞİF only goes the way he is looking. Turn him to face the road, then go forward!', 'KAŞİF sadece baktığı yöne gider. Onu yola çevir, sonra ilerle!'],
  4: ['The road bends at the canyon. Go forward to the corner, then turn to follow the road.', 'Yol kanyonda kıvrılıyor. Köşeye kadar ilerle, sonra yolu takip etmek için dön.'],
  5: ['KAŞİF is facing you this time! Imagine you are standing in his place before you turn him.', 'KAŞİF bu sefer sana bakıyor! Onu döndürmeden önce kendini onun yerinde hayal et.'],
  6: ['Over the ridge! This road turns one way and then the other way.', 'Tepenin ötesine! Bu yol önce bir yöne, sonra öbür yöne dönüyor.'],
  7: ['Oh no, KAŞİF is looking the wrong way! How many turns does it take to face the other way?', 'Eyvah, KAŞİF ters yöne bakıyor! Arkasını dönmek için kaç kez dönmesi gerekir?'],
  8: ['U-Turn Valley: the road turns twice the same way.', 'U Dönüşü Vadisi: yol iki kez aynı yöne dönüyor.'],
  9: ['Careful, some roads lead nowhere. Find the one that really reaches the crystal.', 'Dikkat, bazı yollar bir yere çıkmıyor. Kristale gerçekten ulaşanı bul.'],
  10: ['Crater stairs! Go a tile, turn, go a tile, turn… Watch which way each turn goes.', 'Krater merdiveni! Bir kare git, dön, bir kare git, dön… Her dönüşün hangi yöne olduğuna dikkat et.'],
  11: ['Big steps this time! Each step is a few tiles forward and a turn.', 'Bu sefer büyük basamaklar! Her basamak birkaç kare ilerleme ve bir dönüş.'],
  12: ['Dead ends everywhere! Turn just where the road bends, not a tile too late.', 'Her yerde çıkmaz yollar! Yol kıvrıldığı yerde dön, bir kare bile geç kalma.'],
  13: ['Zigzag Ridge climbs over the top and comes back again. Imagine you are KAŞİF at every bend.', 'Zikzak Sırt tepeyi aşıp yine iniyor. Her kıvrımda kendini KAŞİF’in yerinde hayal et.'],
  14: ['The base is a spiral. The sides get shorter as you go in, so count every side!', 'Üs bir sarmal. İçeri girdikçe kenarlar kısalıyor, her kenarı say!'],
  15: ['Last mission! Read each block set and follow it with your finger. Only one gets KAŞİF to the crystal.', 'Son görev! Her blok setini oku ve parmağınla takip et. KAŞİF’i kristale sadece biri götürür.']
};

/** KAŞİF's tip for a Mars mission: what to look for, never the answer. */
export const marsTip = (id, lang = 'en') => localizePair(TIPS[id], lang);

/** A complete Mars mission, built on top of the base level's id. */
export function marsMission(baseLevel) {
  const maze = MARS_MAZES[baseLevel.id];
  if (!maze) return null;
  const { grid, solution } = buildRotateMaze(maze);
  return {
    ...baseLevel,
    names: maze.names,
    world: Math.ceil(baseLevel.id / 5),
    grid,
    heading: maze.heading,
    // Forward / Turn left / Turn right, like Code.org's maze: no compass arrows.
    blocks: [...MARS_BLOCKS],
    robotRelative: false,
    allowTurns: true,
    curriculum: 1,
    energy: null,
    crystals: [],
    requiredItems: [],
    objective: [TIPS[baseLevel.id][0], TIPS[baseLevel.id][1]],
    hint: ['', ''],
    solution,
    target: solution.length,
    // Every block is placed by hand: Repeat is world 3's lesson.
    loops: false,
    referenceProgram: null,
    quiz: maze.quiz ? structuredClone(maze.quiz) : null,
    theme: 'mars'
  };
}
