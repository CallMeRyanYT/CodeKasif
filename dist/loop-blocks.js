// Scratch-style Repeat block. In the workspace a repeat is two flat cards: the
// top of the C ('loop', with its count, changed with + and −) and the bottom of
// the C ('loop-end'). The blocks between them are inside the repeat. Before a
// run, the cards become the engine's real { type: 'repeat', count, body }.
export const LOOP = 'loop', LOOP_END = 'loop-end';
export const LOOP_MIN = 2, LOOP_MAX = 10, LOOP_START_COUNT = 2;

/** A new Repeat, as the two cards the palette drops in. */
export const newLoop = () => [{ type: LOOP, count: LOOP_START_COUNT }, { type: LOOP_END }];

/** How many repeats are open just before `index` (0 outside, 1 inside a C). */
export function loopDepthAt(blocks, index) {
  let depth = 0;
  for (let i = 0; i < Math.min(index, blocks.length); i++) {
    if (blocks[i]?.type === LOOP) depth++;
    else if (blocks[i]?.type === LOOP_END && depth > 0) depth--;
  }
  return depth;
}

/** The index of the bottom of the C that starts at `index`, or -1. */
export function matchingLoopEnd(blocks, index) {
  let depth = 0;
  for (let i = index; i < blocks.length; i++) {
    if (blocks[i]?.type === LOOP) depth++;
    else if (blocks[i]?.type === LOOP_END && --depth === 0) return i;
  }
  return -1;
}

/**
 * How many cards a drag from `index` carries. Like Scratch, a block takes the
 * blocks under it, but a block inside a Repeat stops at the bottom of its C,
 * so a C is never torn apart.
 */
export function carriedLength(blocks, index) {
  if (loopDepthAt(blocks, index) === 0) return blocks.length - index;
  let depth = 0;
  for (let i = index; i < blocks.length; i++) {
    if (blocks[i]?.type === LOOP) depth++;
    else if (blocks[i]?.type === LOOP_END) { if (depth === 0) return i - index; depth--; }
  }
  return blocks.length - index;
}

/** Cards that count as blocks for stars and limits: the bottom of a C is part of its Repeat. */
export const loopCardCount = blocks => blocks.filter(block => block?.type !== LOOP_END).length;

/**
 * The engine program for the cards, plus where each engine key sits among the
 * cards (to light up the right card while running). Throws 'loop-open',
 * 'loop-empty', 'loop-nested' or 'loop-unmatched' for an unfinished Repeat.
 */
export function loopProgram(blocks) {
  const program = [], keys = new Map();
  let open = null;
  blocks.forEach((block, flat) => {
    if (block?.type === LOOP) {
      if (open) throw new Error('loop-nested');
      open = { type: 'repeat', count: block.count ?? LOOP_START_COUNT, body: [], flat };
      return;
    }
    if (block?.type === LOOP_END) {
      if (!open) throw new Error('loop-unmatched');
      if (!open.body.length) throw new Error('loop-empty');
      keys.set(String(program.length), open.flat);
      program.push({ type: 'repeat', count: open.count, body: open.body });
      open = null;
      return;
    }
    if (open) { keys.set(`${program.length}.${open.body.length}`, flat); open.body.push(block); }
    else { keys.set(String(program.length), flat); program.push(block); }
  });
  if (open) throw new Error('loop-open');
  return { program, keys };
}

/** Engine program → cards (for showing a reference answer in the workspace). */
export function flattenLoops(program = []) {
  return program.flatMap(block => block?.type === 'repeat'
    ? [{ type: LOOP, count: block.count }, ...structuredClone(block.body), { type: LOOP_END }]
    : [structuredClone(block)]);
}
