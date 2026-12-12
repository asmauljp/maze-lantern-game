// Keyboard and mouse input. Held directions repeat through the main loop;
// a click on a neighbouring cell steps the player that way.

import { CELL, MAZE_X, MAZE_Y } from './config.js';

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export function createInput(canvas, handlers) {
  const held = [];
  let queued = null;

  function press(dir) {
    queued = dir;
  }

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      press(KEY_DIRS[event.code]);
    } else if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      handlers.onConfirm();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      handlers.onPause();
    } else if (event.code === 'KeyM') {
      handlers.onMute();
    } else if (event.code === 'KeyR') {
      handlers.onRestart();
    }
  });

  window.addEventListener('keyup', (event) => {
    const at = held.indexOf(event.code);
    if (at >= 0) held.splice(at, 1);
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const cellX = Math.floor((px - MAZE_X) / CELL);
    const cellY = Math.floor((py - MAZE_Y) / CELL);
    handlers.onCellClick(cellX, cellY);
  });

  return {
    // The next direction to try: a fresh press first, then the newest held key.
    nextDirection() {
      if (queued) {
        const dir = queued;
        queued = null;
        return dir;
      }
      if (held.length > 0) return KEY_DIRS[held[held.length - 1]];
      return null;
    },
    clearQueue() {
      queued = null;
    },
  };
}
