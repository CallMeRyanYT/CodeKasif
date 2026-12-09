// Mazes for the worlds where KAŞİF has a facing direction (world 2: Mars, world 3:
// ice). A route is read from the start: R3 = three tiles right (U up, D down,
// L left); `heading` is the way he faces at the start; the last tile is the goal.
//   k  a key lies on this tile (picked up by walking onto it)
//   x  this tile is a gate (it opens once he has the key)
// `decoys` are extra open tiles that lead nowhere. A route may walk back over
// itself only when `backtrack` is set (fetching a key from a dead end).

const STEP = { U: [-1, 0], R: [0, 1], D: [1, 0], L: [0, -1] };
const HEADING = { U: 'up', R: 'right', D: 'down', L: 'left' };
const ORDER = ['up', 'right', 'down', 'left'];
export const ROTATE_BLOCKS = ['forward', 'turnLeft', 'turnRight'];

/** The turns that take KAŞİF from one heading to another (turning round is two turns). */
export function turnsBetween(from, to) {
  const delta = (ORDER.indexOf(to) - ORDER.indexOf(from) + 4) % 4;
  return delta === 0 ? [] : delta === 1 ? ['turnRight'] : delta === 3 ? ['turnLeft'] : ['turnRight', 'turnRight'];
}

/** Builds the 8×8 grid and the answer (Forward and turns, one block each) from a maze. */
export function buildRotateMaze(maze) {
  const grid = Array.from({ length: 8 }, () => Array(8).fill('#'));
  let [row, col] = maze.start, heading = maze.heading || 'right';
  grid[row][col] = 'S';
  const solution = [];
  for (const token of maze.route.split(' ')) {
    if (token === 'k') { grid[row][col] = 'K'; continue; }
    if (token === 'x') { grid[row][col] = 'D'; continue; }
    const way = HEADING[token[0]], [dr, dc] = STEP[token[0]];
    for (const turn of turnsBetween(heading, way)) solution.push({ type: turn });
    heading = way;
    for (let n = 0; n < Number(token.slice(1)); n++) {
      row += dr; col += dc;
      if (row < 0 || row > 7 || col < 0 || col > 7) throw new Error(`Route leaves the board at ${row},${col}`);
      if (grid[row][col] === '#') grid[row][col] = '.';
      else if (!maze.backtrack) throw new Error(`Route crosses itself at ${row},${col}`);
      solution.push({ type: 'forward' });
    }
  }
  grid[row][col] = 'E';
  for (const [r, c] of maze.decoys || []) if (grid[r][c] === '#') grid[r][c] = '.';
  return { grid: grid.map(line => line.join('')), solution };
}

/**
 * The shortest program with Repeat (no Repeat inside a Repeat): each straight
 * part of three or more tiles is one Repeat of Forward; the rest stay single.
 */
export function referenceFromSolution(solution) {
  const result = [];
  for (let i = 0; i < solution.length;) {
    let n = 0;
    while (solution[i + n]?.type === 'forward') n++;
    if (n >= 3) { result.push({ type: 'repeat', count: n, body: [{ type: 'forward' }] }); i += n; }
    else if (n) { for (let k = 0; k < n; k++) result.push({ type: 'forward' }); i += n; }
    else { result.push({ ...solution[i] }); i++; }
  }
  return result;
}
