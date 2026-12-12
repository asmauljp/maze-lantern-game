// Lantern Maze — every tuning number and colour in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLS = 31;
export const ROWS = 19;
export const CELL = 32;
export const MAZE_X = 16;
export const MAZE_Y = 96;
export const MAZE_W = COLS * CELL;
export const MAZE_H = ROWS * CELL;

export const SIDE_X = MAZE_X + MAZE_W + 24;
export const SIDE_W = VIEW_W - SIDE_X - 16;
export const MINIMAP_W = 200;
export const MINIMAP_H = 124;

export const STEP_MS = 140;
export const GUARD_MS = 400;
export const SPIKE_PENALTY_S = 5;
export const START_LIVES = 3;

export const LEVELS = [
  { name: 'The Outer Halls', seed: 7, lantern: 4.6, doors: 0, guards: 0, spikes: 0, braid: 10 },
  { name: 'The Locked Vault', seed: 12, lantern: 4.0, doors: 1, guards: 0, spikes: 6, braid: 8 },
  { name: 'The Shadow Deep', seed: 21, lantern: 3.2, doors: 1, guards: 2, spikes: 12, braid: 6 },
];

export const PALETTE = {
  bg: '#070b1d',
  panel: '#101736',
  panelEdge: '#2b3a6e',
  floor: '#1e2952',
  floorLit: '#4a3a22',
  floorSeen: '#7a6238',
  wall: '#35498c',
  wallTop: '#6f8ce0',
  wallSeen: '#35498c',
  wallDark: '#141d42',
  ink: '#eef2ff',
  dim: '#93a4d8',
  amber: '#ffb84d',
  gold: '#ffd94d',
  goldDeep: '#c98f1b',
  teal: '#2fd4c4',
  violet: '#9b5cff',
  violetDark: '#4b2a86',
  red: '#ff5d6c',
  steel: '#c7d2f2',
};
