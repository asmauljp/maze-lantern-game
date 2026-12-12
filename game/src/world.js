// Game state and rules: levels, movement, keys and doors, spike traps,
// patrolling shadow guards, lives, timer and steps. No drawing happens here.

import { COLS, ROWS, LEVELS, STEP_MS, GUARD_MS, SPIKE_PENALTY_S, START_LIVES } from './config.js';
import { generateMaze, bfsDistances, bfsPath, farthestCell, deadEnds, keyOf } from './maze.js';
import { pick } from './random.js';

export function createGame() {
  return {
    screen: 'title', // title | play | paused | clear | over | win
    levelIndex: 0,
    lives: START_LIVES,
    totalTime: 0,
    totalSteps: 0,
    best: loadBest(),
    level: null,
    message: '',
    messageUntil: 0,
    shake: 0,
    flash: 0,
    particles: [],
    clock: 0,
  };
}

function loadBest() {
  try {
    const raw = localStorage.getItem('lantern-maze-best');
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch (err) {
    return null;
  }
}

function saveBest(seconds) {
  try {
    localStorage.setItem('lantern-maze-best', String(Math.round(seconds)));
  } catch (err) {
    // Storage may be unavailable (private mode); the game plays on without it.
  }
}

// Build one level: maze, exit gate, optional locked door with its key hidden
// on the start side, spike traps and guard patrol routes.
export function buildLevel(levelIndex, seedOverride) {
  const spec = LEVELS[levelIndex];
  const seed = seedOverride === undefined ? spec.seed : seedOverride;
  // A locked door only matters if it truly blocks the way: with the door
  // shut, the exit must be unreachable. Braiding adds loops that can sneak
  // around a door, so if no cell on the solution route is a genuine
  // chokepoint, rebuild the same seed with fewer loops until one is.
  let built = null;
  for (let braid = spec.braid; braid >= 0 && !built; braid -= 2) {
    const attempt = generateMaze(seed + levelIndex * 101, Math.max(0, braid));
    const exit = farthestCell(attempt.grid, attempt.start.x, attempt.start.y);
    const solution = bfsPath(attempt.grid, attempt.start.x, attempt.start.y, exit.x, exit.y, null) || [];
    let doorCell = null;
    if (spec.doors > 0 && solution.length > 12) {
      const preferred = Math.floor(solution.length * 0.58);
      for (let offset = 0; offset < solution.length && !doorCell; offset++) {
        for (const at of [preferred + offset, preferred - offset]) {
          if (at < 4 || at >= solution.length - 3) continue;
          const cell = solution[at];
          const blocked = new Set([keyOf(cell.x, cell.y)]);
          const reach = bfsDistances(attempt.grid, attempt.start.x, attempt.start.y, blocked);
          if (reach[keyOf(exit.x, exit.y)] === -1) {
            doorCell = cell;
            break;
          }
        }
      }
      if (!doorCell && braid > 0) continue; // too many loops; rebuild tighter
    }
    built = { grid: attempt.grid, start: attempt.start, rand: attempt.rand, exit, solution, doorCell };
  }
  const { grid, start, rand, exit, solution } = built;

  let door = null;
  let keyCell = null;
  if (built.doorCell) {
    door = { x: built.doorCell.x, y: built.doorCell.y, open: false };
    const blocked = new Set([keyOf(door.x, door.y)]);
    const reach = bfsDistances(grid, start.x, start.y, blocked);
    const ends = deadEnds(grid, rand).filter((c) => {
      const d = reach[keyOf(c.x, c.y)];
      return d > 6 && !(c.x === start.x && c.y === start.y);
    });
    keyCell = ends.length > 0 ? ends[0] : { x: start.x, y: start.y - 2 };
  }

  const reserved = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  if (door) reserved.add(keyOf(door.x, door.y));
  if (keyCell) reserved.add(keyOf(keyCell.x, keyCell.y));

  const spikes = [];
  if (spec.spikes > 0) {
    const spots = deadEnds(grid, rand).concat(solution.filter((_, i) => i % 7 === 3));
    for (const spot of spots) {
      if (spikes.length >= spec.spikes) break;
      const k = keyOf(spot.x, spot.y);
      if (reserved.has(k) || spikes.some((s) => s.x === spot.x && s.y === spot.y)) continue;
      spikes.push({ x: spot.x, y: spot.y, armed: true });
      reserved.add(k);
    }
  }

  const guards = [];
  for (let i = 0; i < spec.guards; i++) {
    const route = makePatrol(grid, rand, start, exit, reserved);
    if (route && route.length > 3) {
      guards.push({ route, index: 0, dir: 1, x: route[0].x, y: route[0].y, px: route[0].x, py: route[0].y, timer: i * 170 });
    }
  }

  return {
    spec,
    seed,
    grid,
    start,
    exit,
    solution,
    door,
    keyCell,
    keyTaken: false,
    keysFound: 0,
    spikes,
    guards,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 1, moving: null },
    keys: 0,
    steps: 0,
    time: 0,
    revealed: new Uint8Array(COLS * ROWS),
    invulnUntil: 0,
  };
}

// A patrol route: shortest path between two distant dead ends, walked back
// and forth. Deterministic because it comes from the level seed.
function makePatrol(grid, rand, start, exit, reserved) {
  const ends = deadEnds(grid, rand).filter((c) => !reserved.has(keyOf(c.x, c.y)));
  if (ends.length < 2) return null;
  const a = ends[0];
  const dist = bfsDistances(grid, a.x, a.y, null);
  let b = ends[1];
  let best = -1;
  for (const c of ends) {
    const d = dist[keyOf(c.x, c.y)];
    if (d > best && !(c.x === start.x && c.y === start.y)) {
      best = d;
      b = c;
    }
  }
  const path = bfsPath(grid, a.x, a.y, b.x, b.y, null);
  if (!path) return null;
  return [{ x: a.x, y: a.y }].concat(path);
}

export function startRun(game) {
  game.levelIndex = 0;
  game.lives = START_LIVES;
  game.totalTime = 0;
  game.totalSteps = 0;
  game.level = buildLevel(0);
  revealAround(game);
  game.screen = 'play';
}

export function nextLevel(game) {
  game.levelIndex++;
  if (game.levelIndex >= LEVELS.length) {
    game.screen = 'win';
    if (game.best === null || game.totalTime < game.best) {
      game.best = game.totalTime;
      saveBest(game.totalTime);
    }
    return;
  }
  game.level = buildLevel(game.levelIndex);
  revealAround(game);
  game.screen = 'play';
}

export function retryLevel(game) {
  game.lives = START_LIVES;
  game.level = buildLevel(game.levelIndex);
  revealAround(game);
  game.screen = 'play';
}

// Fog of war: everything inside the lantern radius becomes permanently seen.
export function revealAround(game) {
  const level = game.level;
  const radius = level.spec.lantern;
  const px = level.player.x;
  const py = level.player.y;
  const r = Math.ceil(radius);
  for (let y = py - r; y <= py + r; y++) {
    for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const dx = x - px;
      const dy = y - py;
      if (dx * dx + dy * dy <= radius * radius) level.revealed[keyOf(x, y)] = 1;
    }
  }
}

function cellBlocked(level, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (level.grid[keyOf(x, y)] === 1) return true;
  if (level.door && !level.door.open && level.door.x === x && level.door.y === y) return true;
  return false;
}

// Try to step the player one cell. Returns an event name for sound/feedback:
// 'step' | 'bump' | 'key' | 'door' | 'locked' | 'spike' | 'exit' | 'caught'.
export function tryStep(game, dx, dy) {
  const level = game.level;
  const player = level.player;
  if (player.moving) return null;
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (dx !== 0) player.facing = dx;
  if (level.door && !level.door.open && level.door.x === nx && level.door.y === ny) {
    if (level.keys > 0) {
      level.keys--;
      level.door.open = true;
      say(game, 'The golden door swings open');
      return 'door';
    }
    say(game, 'Locked. Find the golden key');
    return 'locked';
  }
  if (cellBlocked(level, nx, ny)) return 'bump';
  player.moving = { fromX: player.x, fromY: player.y, toX: nx, toY: ny, t: 0 };
  player.x = nx;
  player.y = ny;
  level.steps++;
  game.totalSteps++;
  revealAround(game);
  if (level.keyCell && !level.keyTaken && level.keyCell.x === nx && level.keyCell.y === ny) {
    level.keyTaken = true;
    level.keys++;
    level.keysFound++;
    say(game, 'Golden key found');
    burst(game, nx, ny, '#ffd94d', 14);
    return 'key';
  }
  const spike = level.spikes.find((s) => s.armed && s.x === nx && s.y === ny);
  if (spike) {
    spike.armed = false;
    level.time += SPIKE_PENALTY_S;
    game.totalTime += SPIKE_PENALTY_S;
    game.shake = 260;
    game.flash = 200;
    say(game, 'Spike trap! +' + SPIKE_PENALTY_S + ' seconds');
    return 'spike';
  }
  if (level.exit.x === nx && level.exit.y === ny) {
    burst(game, nx, ny, '#ffd94d', 42);
    burst(game, nx, ny, '#fff3c4', 24);
    game.screen = 'clear';
    return 'exit';
  }
  if (guardTouching(game)) return loseLife(game);
  return 'step';
}

function guardTouching(game) {
  const level = game.level;
  if (game.clock < level.invulnUntil) return false;
  return level.guards.some((g) => g.x === level.player.x && g.y === level.player.y);
}

function loseLife(game) {
  const level = game.level;
  game.lives--;
  game.shake = 340;
  game.flash = 260;
  burst(game, level.player.x, level.player.y, '#9b5cff', 20);
  if (game.lives <= 0) {
    game.screen = 'over';
    return 'caught';
  }
  say(game, 'Caught by a shadow! ' + game.lives + (game.lives === 1 ? ' life' : ' lives') + ' left');
  level.player.x = level.start.x;
  level.player.y = level.start.y;
  level.player.px = level.start.x;
  level.player.py = level.start.y;
  level.player.moving = null;
  level.invulnUntil = game.clock + 1600;
  revealAround(game);
  return 'caught';
}

export function say(game, text) {
  game.message = text;
  game.messageUntil = game.clock + 2600;
}

export function burst(game, cellX, cellY, colour, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
    const speed = 0.6 + (i % 7) * 0.22;
    game.particles.push({
      x: cellX + 0.5,
      y: cellY + 0.5,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      life: 0,
      maxLife: 700 + (i % 6) * 130,
      colour,
      size: 3 + (i % 4),
    });
  }
}

// Advance timers, slide animation, guards and particles by dt milliseconds.
// Returns an event name when a guard catches the player mid-patrol.
export function update(game, dt) {
  game.clock += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);
  for (const p of game.particles) {
    p.life += dt;
    p.x += (p.vx * dt) / 1000;
    p.y += (p.vy * dt) / 1000;
    p.vy += (1.6 * dt) / 1000;
  }
  game.particles = game.particles.filter((p) => p.life < p.maxLife);
  if (game.screen !== 'play' || !game.level) return null;
  const level = game.level;
  level.time += dt / 1000;
  game.totalTime += dt / 1000;
  const player = level.player;
  if (player.moving) {
    player.moving.t += dt / STEP_MS;
    const t = Math.min(1, player.moving.t);
    player.px = player.moving.fromX + (player.moving.toX - player.moving.fromX) * t;
    player.py = player.moving.fromY + (player.moving.toY - player.moving.fromY) * t;
    if (t >= 1) player.moving = null;
  } else {
    player.px = player.x;
    player.py = player.y;
  }
  let event = null;
  for (const guard of level.guards) {
    guard.timer += dt;
    while (guard.timer >= GUARD_MS) {
      guard.timer -= GUARD_MS;
      guard.index += guard.dir;
      if (guard.index >= guard.route.length - 1) {
        guard.index = guard.route.length - 1;
        guard.dir = -1;
      } else if (guard.index <= 0) {
        guard.index = 0;
        guard.dir = 1;
      }
      guard.x = guard.route[guard.index].x;
      guard.y = guard.route[guard.index].y;
    }
    const next = guard.route[Math.max(0, Math.min(guard.route.length - 1, guard.index + guard.dir))];
    const frac = guard.timer / GUARD_MS;
    guard.px = guard.x + (next.x - guard.x) * frac;
    guard.py = guard.y + (next.y - guard.y) * frac;
  }
  if (guardTouching(game)) event = loseLife(game);
  return event;
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return mm + ':' + ss;
}
