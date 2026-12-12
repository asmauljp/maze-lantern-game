# Lantern Maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/asmauljp/maze-lantern-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/asmauljp/maze-lantern-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

You are a small explorer with a lantern in a dark maze. The lantern light
reveals the corridors around you, and the map in the corner fills in as you
explore. Reach the glowing golden gate to escape each maze — every second and
every step counts.

## How to play

- **Move:** arrow keys, WASD, or click a neighbouring cell.
- **Pause:** P or Esc. **Restart level:** R. **Mute:** M.
- The run is timed and your steps are counted. Your best escape time is kept
  on this device.

## The three mazes

1. **The Outer Halls** — learn the lantern and the map.
2. **The Locked Vault** — a golden door blocks the way out; detour to find
   the key. Spike traps cost +5 seconds.
3. **The Shadow Deep** — your lantern burns lower, and shadow guards patrol
   the corridors. Get caught and you lose one of three lives.

## Running it

The game is plain HTML, CSS and JavaScript with no dependencies and no
network access. Open `game/index.html` in a browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

`main.ts` assembles the submission (game + screenshots + dossier) and is run
by the make.fun harness with Node 22.

## Layout

- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded randomness
- `game/src/maze.js` — maze generation and pathfinding
- `game/src/world.js` — game state and rules
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — all drawing
- `game/src/sound.js` — WebAudio bleeps
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — boot and main loop

MIT licensed; see `LICENSE`.
