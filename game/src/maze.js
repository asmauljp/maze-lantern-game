// Maze generation (recursive backtracker) plus breadth-first search helpers.
// The grid is COLS x ROWS cells; 1 is a wall, 0 is open floor. Rooms live on
// odd coordinates and the carver knocks through the wall between two rooms.

import { COLS, ROWS } from './config.js';
import { makeRandom, randInt, shuffle } from './random.js';

export const DIRS = [
  { x: 1, y: 0, name: 'right' },
  { x: -1, y: 0, name: 'left' },
  { x: 0, y: 1, name: 'down' },
  { x: 0, y: -1, name: 'up' },
];

export function keyOf(x, y) {
  return y * COLS + x;
}

export function inside(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function generateMaze(seed, braidCount) {
  const rand = makeRandom(seed * 2654435761);
  const grid = new Uint8Array(COLS * ROWS).fill(1);
  const start = { x: 1, y: ROWS - 2 };
  const stack = [start];
  grid[keyOf(start.x, start.y)] = 0;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.x * 2;
      const ny = cur.y + d.y * 2;
      if (inside(nx, ny) && grid[keyOf(nx, ny)] === 1) options.push({ d, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const choice = options[randInt(rand, options.length)];
    grid[keyOf(cur.x + choice.d.x, cur.y + choice.d.y)] = 0;
    grid[keyOf(choice.nx, choice.ny)] = 0;
    stack.push({ x: choice.nx, y: choice.ny });
  }
  // Braiding: knock out a few extra walls so the maze has loops to escape
  // through instead of one single forced route.
  let knocked = 0;
  let guard = 0;
  while (knocked < braidCount && guard < 400) {
    guard++;
    const x = 1 + randInt(rand, COLS - 2);
    const y = 1 + randInt(rand, ROWS - 2);
    if (grid[keyOf(x, y)] !== 1) continue;
    const horizontal = grid[keyOf(x - 1, y)] === 0 && grid[keyOf(x + 1, y)] === 0;
    const vertical = grid[keyOf(x, y - 1)] === 0 && grid[keyOf(x, y + 1)] === 0;
    if (horizontal !== vertical) {
      grid[keyOf(x, y)] = 0;
      knocked++;
    }
  }
  return { grid, start, rand };
}

// Breadth-first distances from (sx, sy). `blocked` is an optional Set of cell
// keys treated as walls (used for the locked door).
export function bfsDistances(grid, sx, sy, blocked) {
  const dist = new Int32Array(COLS * ROWS).fill(-1);
  const queue = [keyOf(sx, sy)];
  dist[queue[0]] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % COLS;
    const cy = Math.floor(cur / COLS);
    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!inside(nx, ny)) continue;
      const nk = keyOf(nx, ny);
      if (dist[nk] !== -1 || grid[nk] === 1) continue;
      if (blocked && blocked.has(nk)) continue;
      dist[nk] = dist[cur] + 1;
      queue.push(nk);
    }
  }
  return dist;
}

// Shortest path from (sx, sy) to (tx, ty) as a list of cells, start excluded.
export function bfsPath(grid, sx, sy, tx, ty, blocked) {
  const dist = bfsDistances(grid, tx, ty, blocked);
  if (dist[keyOf(sx, sy)] < 0) return null;
  const path = [];
  let x = sx;
  let y = sy;
  while (x !== tx || y !== ty) {
    const here = dist[keyOf(x, y)];
    let moved = false;
    for (const d of DIRS) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (inside(nx, ny) && dist[keyOf(nx, ny)] === here - 1) {
        x = nx;
        y = ny;
        path.push({ x, y });
        moved = true;
        break;
      }
    }
    if (!moved) return null;
  }
  return path;
}

// The open cell farthest (by walking distance) from the start: the exit gate.
export function farthestCell(grid, sx, sy) {
  const dist = bfsDistances(grid, sx, sy, null);
  let best = { x: sx, y: sy };
  let bestDist = -1;
  for (let y = 1; y < ROWS - 1; y += 2) {
    for (let x = 1; x < COLS - 1; x += 2) {
      const d = dist[keyOf(x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

// Dead-end rooms (open cells with a single open neighbour), shuffled.
export function deadEnds(grid, rand) {
  const ends = [];
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (grid[keyOf(x, y)] !== 0) continue;
      let open = 0;
      for (const d of DIRS) if (grid[keyOf(x + d.x, y + d.y)] === 0) open++;
      if (open === 1) ends.push({ x, y });
    }
  }
  return shuffle(rand, ends);
}
