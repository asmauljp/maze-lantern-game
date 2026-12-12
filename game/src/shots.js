// Screenshot staging: an autopilot walks the real solution route from a
// fresh state, so every shot is a deterministic moment of actual play.
// Scenes: play (level 1 mid-maze), key (level 2, key in hand at the locked
// door), guard (level 3, a shadow guard close by), finish (level 2 cleared).

import { buildLevel, revealAround, tryStep, burst } from './world.js';
import { bfsPath, bfsDistances, keyOf } from './maze.js';
import { COLS } from './config.js';

function snapPlayer(game) {
  const player = game.level.player;
  player.moving = null;
  player.px = player.x;
  player.py = player.y;
}

// Walk a list of cells through the real rules (keys, doors, spikes all apply).
function walkCells(game, cells) {
  const level = game.level;
  level.invulnUntil = Number.MAX_SAFE_INTEGER;
  for (const cell of cells) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const dx = cell.x - level.player.x;
      const dy = cell.y - level.player.y;
      if (dx === 0 && dy === 0) break;
      const event = tryStep(game, Math.sign(dx), Math.sign(dy));
      snapPlayer(game);
      if (event !== 'door') break;
    }
  }
  level.invulnUntil = 0;
  revealAround(game);
}

// Full route through a level: detour to the key first when there is a door.
function fullRoute(level) {
  if (!level.door || !level.keyCell) {
    return bfsPath(level.grid, level.start.x, level.start.y, level.exit.x, level.exit.y, null) || [];
  }
  const blocked = new Set([keyOf(level.door.x, level.door.y)]);
  const toKey = bfsPath(level.grid, level.start.x, level.start.y, level.keyCell.x, level.keyCell.y, blocked) || [];
  const toExit = bfsPath(level.grid, level.keyCell.x, level.keyCell.y, level.exit.x, level.exit.y, null) || [];
  return toKey.concat(toExit);
}

function setClockwork(game, earlierSeconds, earlierSteps) {
  const level = game.level;
  level.time = level.steps * 0.85 + 8;
  game.totalTime = earlierSeconds + level.time;
  game.totalSteps = earlierSteps + level.steps;
  game.clock = 60000;
}

export function stageShot(game, scene, seed) {
  game.particles = [];
  game.message = '';
  game.lives = 3;
  if (scene === 'key') {
    game.levelIndex = 1;
    game.level = buildLevel(1, seed);
    const level = game.level;
    const blocked = new Set([keyOf(level.door.x, level.door.y)]);
    const toKey = bfsPath(level.grid, level.start.x, level.start.y, level.keyCell.x, level.keyCell.y, blocked) || [];
    const toDoor = bfsPath(level.grid, level.keyCell.x, level.keyCell.y, level.door.x, level.door.y, null) || [];
    // Stop one cell short of the door, key in hand, facing the lock.
    walkCells(game, toKey.concat(toDoor.slice(0, -1)));
    level.player.facing = Math.sign(level.door.x - level.player.x) || 1;
    game.message = 'Golden key found';
    setClockwork(game, 96, 187);
    game.messageUntil = game.clock + 2000;
  } else if (scene === 'guard') {
    game.levelIndex = 2;
    game.level = buildLevel(2, seed);
    const level = game.level;
    const route = fullRoute(level);
    walkCells(game, route.slice(0, Math.floor(route.length * 0.52)));
    placeGuardNearPlayer(game);
    setClockwork(game, 214, 402);
  } else if (scene === 'finish') {
    game.levelIndex = 1;
    game.level = buildLevel(1, seed);
    const level = game.level;
    walkCells(game, fullRoute(level));
    // Freeze the celebration burst mid-flight.
    game.particles = [];
    burst(game, level.exit.x, level.exit.y, '#ffd94d', 42);
    burst(game, level.exit.x, level.exit.y, '#fff3c4', 24);
    for (const p of game.particles) {
      p.life = 280;
      p.x += p.vx * 0.28;
      p.y += p.vy * 0.28 + 0.06;
    }
    setClockwork(game, 96, 187);
  } else {
    // Default scene: level 1, a little under halfway to the gate.
    game.levelIndex = 0;
    game.level = buildLevel(0, seed);
    const route = fullRoute(game.level);
    walkCells(game, route.slice(0, Math.floor(route.length * 0.58)));
    setClockwork(game, 0, 0);
  }
  if (scene !== 'finish') game.screen = 'play';
  snapPlayer(game);
  revealAround(game);
}

// Park the first guard two cells from the player so the threat reads clearly.
function placeGuardNearPlayer(game) {
  const level = game.level;
  if (level.guards.length === 0) return;
  const dist = bfsDistances(level.grid, level.player.x, level.player.y, null);
  let spot = null;
  for (let y = 1; y < 18 && !spot; y++) {
    for (let x = 1; x < COLS - 1; x++) {
      if (dist[keyOf(x, y)] === 2 && level.grid[keyOf(x, y)] === 0) {
        spot = { x, y };
        break;
      }
    }
  }
  if (!spot) return;
  const guard = level.guards[0];
  guard.route = [spot, { x: level.player.x, y: level.player.y }];
  guard.index = 0;
  guard.dir = 1;
  guard.x = spot.x;
  guard.y = spot.y;
  guard.px = spot.x;
  guard.py = spot.y;
  guard.timer = 0;
}
