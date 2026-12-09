import { localizePair } from './i18n.js';
// World 3 (KOD USTASI / Code Master): fifteen missions on icy Neptune, on the 8×8 board.
// KAŞİF keeps Forward, Turn left and Turn right from Mars and learns Repeat:
// mission 1 teaches it (one block inside Repeat, then +), and the roads get long
// enough that only Repeats keep programs short. Later missions repeat whole
// patterns (stairs, a lake rim), add dead ends, and a key to fetch before a gate.

import { ROTATE_BLOCKS, buildRotateMaze, referenceFromSolution } from './rotate-mazes.js';

const F = { type: 'forward' }, TL = { type: 'turnLeft' }, TR = { type: 'turnRight' };
const repeat = (count, ...body) => ({ type: 'repeat', count, body });

export const ICE_MAZES = {
  1: { start: [3, 1], heading: 'right', route: 'R5', names: ['Repeat It!', 'Tekrarla!'] },
  2: { start: [6, 0], heading: 'right', route: 'R6 U5', names: ['Neptune Highway', 'Neptün Otoyolu'] },
  3: { start: [0, 6], heading: 'down', route: 'D6 L5', names: ['Glacier Corner', 'Buzul Köşesi'] },
  4: { start: [6, 0], heading: 'right', route: 'R3 U4 R4', names: ['Frozen Ridge', 'Donmuş Sırt'] },
  5: { start: [1, 1], heading: 'right', route: 'R5 D4 L5', names: ['U-Turn Lake', 'U Dönüşü Gölü'] },
  // The stairs repeat a whole pattern: Repeat 6 × (Forward, Turn right, Forward, Turn left), then Forward.
  6: { start: [0, 0], heading: 'right', route: 'R1 D1 R1 D1 R1 D1 R1 D1 R1 D1 R1 D1 R1',
    reference: [repeat(6, F, TR, F, TL), F], names: ['Ice Stairs', 'Buz Merdiveni'] },
  7: { start: [7, 3], heading: 'up', route: 'U6 R3', decoys: [[0, 3], [1, 2], [1, 1], [4, 4], [4, 5]], names: ['Wrong Turn?', 'Yanlış Dönüş?'] },
  8: { start: [0, 0], heading: 'right', route: 'R7 D2 L7 D2 R7', names: ['Snake Road', 'Yılan Yolu'] },
  9: { start: [7, 0], heading: 'up', route: 'U2 R2 U2 R2 U2 R2 U1',
    reference: [repeat(3, F, F, TR, F, F, TL), F], names: ['Big Steps', 'Büyük Basamaklar'] },
  10: { start: [1, 1], heading: 'right', route: 'R5 D5 L5 U3',
    reference: [repeat(3, F, F, F, F, F, TR), repeat(3, F)], names: ['Frozen Lake Rim', 'Donmuş Göl Kıyısı'] },
  11: { start: [7, 0], heading: 'up', route: 'U3 R2 D3 R2 U3 R2 D3', names: ['Frost Waves', 'Kırağı Dalgaları'] },
  // The key is up a dead end: fetch it, turn round, and walk back to the gate.
  12: { start: [4, 0], heading: 'right', route: 'R2 U3 k D3 R3 x R2', backtrack: true, names: ['Key in the Ice', 'Buzdaki Anahtar'] },
  13: { start: [7, 0], heading: 'right', route: 'R4 U4 R3 U3', decoys: [[7, 5], [2, 4], [1, 4], [4, 7]], names: ['Dead Ends', 'Çıkmaz Yollar'] },
  14: { start: [0, 0], heading: 'right', route: 'R7 D7 L7 U5 R5 D3', names: ['Ice Spiral', 'Buz Sarmalı'] },
  15: { start: [7, 0], heading: 'up', route: 'U3 R3 U3 k D3 R3 x R1 U4', backtrack: true, decoys: [[3, 0], [5, 4]], names: ['Neptune Station', 'Neptün İstasyonu'] }
};

const TIPS = {
  1: ['A long straight road! Put one block inside Repeat and tap + until it is enough.', 'Uzun, dümdüz bir yol! Tekrarla’nın içine bir blok koy ve yetene kadar +’ya dokun.'],
  2: ['Two long straight parts and one turn. Let a Repeat do each straight part!', 'İki uzun düz parça ve bir dönüş. Her düz parçayı bir Tekrarla yapsın!'],
  3: ['KAŞİF is facing you again. Count the tiles, then picture yourself in his place at the corner.', 'KAŞİF yine sana bakıyor. Kareleri say, sonra köşede kendini onun yerinde hayal et.'],
  4: ['Over the frozen ridge: three straight parts, so how many Repeats?', 'Donmuş sırtın üstünden: üç düz parça, peki kaç Tekrarla?'],
  5: ['Around the lake: the road turns twice the same way.', 'Gölün etrafında: yol iki kez aynı yöne dönüyor.'],
  6: ['Ice stairs! The same few moves happen again and again. Put that whole pattern inside one Repeat.', 'Buz merdiveni! Aynı birkaç hareket tekrar tekrar oluyor. O desenin tamamını tek bir Tekrarla’nın içine koy.'],
  7: ['Careful, some roads lead nowhere. Count exactly how far to go before you turn.', 'Dikkat, bazı yollar bir yere çıkmıyor. Dönmeden önce tam olarak ne kadar gideceğini say.'],
  8: ['Snake Road is very long. Each long straight part deserves its own Repeat.', 'Yılan Yolu çok uzun. Her uzun düz parça kendi Tekrarla’sını hak ediyor.'],
  9: ['Big icy steps! Find the moves of one step and repeat the whole step.', 'Büyük buzlu basamaklar! Bir basamağın hareketlerini bul ve basamağın tamamını tekrarla.'],
  10: ['Walk around the frozen lake. Every side looks the same, so one Repeat can do most of the work!', 'Donmuş gölün çevresinde yürü. Her kenar aynı görünüyor, yani işin çoğunu bir Tekrarla yapabilir!'],
  11: ['Frost waves rise and fall again and again. Watch which way each turn goes!', 'Kırağı dalgaları tekrar tekrar yükselip iniyor. Her dönüşün hangi yöne olduğuna dikkat et!'],
  12: ['A locked gate! The key waits in a dead end. Fetch it, turn round, and come back.', 'Kilitli bir kapı! Anahtar bir çıkmazın sonunda. Onu al, arkanı dön ve geri gel.'],
  13: ['Dead ends everywhere! Repeat exactly enough, not one tile too many.', 'Her yerde çıkmaz yollar! Tam yetecek kadar tekrarla, bir kare bile fazla değil.'],
  14: ['The ice spiral gets shorter as you go in. Count every side before you build.', 'Buz sarmalı içeri girdikçe kısalıyor. Kodlamadan önce her kenarı say.'],
  15: ['Neptune Station! Find the key, open the gate and reach the crystal, with as few blocks as you can.', 'Neptün İstasyonu! Anahtarı bul, kapıyı aç ve kristale ulaş, hem de olabildiğince az blokla.']
};

/** KAŞİF's tip for an ice mission: what to look for, never the answer. */
export const iceTip = (id, lang = 'en') => localizePair(TIPS[id], lang);

/** A complete ice mission, built on top of the base level's id. */
export function iceMission(baseLevel) {
  const maze = ICE_MAZES[baseLevel.id];
  if (!maze) return null;
  const { grid, solution } = buildRotateMaze(maze);
  return {
    ...baseLevel,
    names: maze.names,
    world: Math.ceil(baseLevel.id / 5),
    grid,
    heading: maze.heading,
    blocks: [...ROTATE_BLOCKS],
    robotRelative: false,
    allowTurns: true,
    curriculum: 2,
    energy: null,
    crystals: [],
    requiredItems: [],
    objective: [TIPS[baseLevel.id][0], TIPS[baseLevel.id][1]],
    hint: ['', ''],
    solution,
    target: solution.length,
    loops: true,
    referenceProgram: maze.reference || referenceFromSolution(solution),
    quiz: null,
    theme: 'ice'
  };
}
