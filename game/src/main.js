// Boot and main loop: wires input, world rules, sound and rendering.
// With ?shot=<scene>&seed=<n> the game stages one deterministic screenshot
// moment instead of starting interactive play.

import { createGame, buildLevel, startRun, nextLevel, retryLevel, tryStep, update, revealAround } from './world.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { playSound, toggleMute } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = createGame();

const params = new URLSearchParams(window.location.search);
const shotScene = params.get('shot');

if (shotScene) {
  // Full-bleed canvas so a screenshot is exactly the 1280x720 playfield.
  document.querySelector('main').style.cssText = 'padding:0;gap:0;min-height:0;display:block';
  document.querySelector('.status').style.display = 'none';
  canvas.style.cssText = 'width:1280px;height:720px;border-radius:0;box-shadow:none;display:block';
  const seed = Number(params.get('seed')) || 7;
  stageShot(game, shotScene, seed);
  drawScene(ctx, game);
  requestAnimationFrame(() => {
    drawScene(ctx, game);
    window.__shotReady = true;
  });
} else {
  game.level = buildLevel(0);
  revealAround(game);
  const input = createInput(canvas, {
    onConfirm() {
      if (game.screen === 'title' || game.screen === 'win') startRun(game);
      else if (game.screen === 'clear') nextLevel(game);
      else if (game.screen === 'over') retryLevel(game);
      input.clearQueue();
    },
    onPause() {
      if (game.screen === 'play') game.screen = 'paused';
      else if (game.screen === 'paused') game.screen = 'play';
    },
    onMute() {
      toggleMute();
    },
    onRestart() {
      if (game.screen === 'play' || game.screen === 'paused') retryLevel(game);
    },
    onCellClick(cellX, cellY) {
      if (game.screen === 'title' || game.screen === 'clear' || game.screen === 'over' || game.screen === 'win') {
        this.onConfirm();
        return;
      }
      if (game.screen !== 'play' || !game.level) return;
      const player = game.level.player;
      const dx = cellX - player.x;
      const dy = cellY - player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        playSound(tryStep(game, dx, dy));
      }
    },
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    if (game.screen === 'play' && game.level && !game.level.player.moving) {
      const dir = input.nextDirection();
      if (dir) playSound(tryStep(game, dir.x, dir.y));
    }
    const event = update(game, game.screen === 'paused' ? 0 : dt);
    if (event) playSound(event);
    drawScene(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
