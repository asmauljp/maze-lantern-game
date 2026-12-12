// Drawing only: the maze under lantern light, fog of war, the explorer and
// shadow guards, the golden exit gate, HUD, minimap and screen panels.

import {
  VIEW_W, VIEW_H, COLS, ROWS, CELL, MAZE_X, MAZE_Y, MAZE_W, MAZE_H,
  SIDE_X, SIDE_W, MINIMAP_W, MINIMAP_H, PALETTE,
} from './config.js';
import { keyOf } from './maze.js';
import { formatTime } from './world.js';
import { isMuted } from './sound.js';

const TITLE_FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const MONO_FONT = '"Consolas", "SF Mono", monospace';

function cellPx(x) { return MAZE_X + x * CELL; }
function cellPy(y) { return MAZE_Y + y * CELL; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawScene(ctx, game) {
  const level = game.level;
  ctx.save();
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (game.shake > 0) {
    const mag = Math.min(7, game.shake / 45);
    const t = game.clock / 16;
    ctx.translate(Math.sin(t * 2.1) * mag, Math.cos(t * 2.7) * mag);
  }
  if (level) {
    drawMaze(ctx, game);
    drawSidebar(ctx, game);
  }
  drawHud(ctx, game);
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(255,60,80,' + (game.flash / 900).toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawMessage(ctx, game);
  drawScreen(ctx, game);
  if (level) drawParticles(ctx, game);
  ctx.restore();
}

function lightAt(level, x, y) {
  const dx = x + 0.5 - (level.player.px + 0.5);
  const dy = y + 0.5 - (level.player.py + 0.5);
  const dist = Math.sqrt(dx * dx + dy * dy);
  const radius = level.spec.lantern;
  if (dist >= radius) return 0;
  const f = 1 - dist / radius;
  return f * f;
}

function drawMaze(ctx, game) {
  const level = game.level;
  // Frame behind the maze.
  ctx.fillStyle = '#0d1430';
  roundRect(ctx, MAZE_X - 6, MAZE_Y - 6, MAZE_W + 12, MAZE_H + 12, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = cellPx(x);
      const py = cellPy(y);
      const seen = level.revealed[keyOf(x, y)] === 1;
      const light = lightAt(level, x, y);
      if (level.grid[keyOf(x, y)] === 1) {
        // Raised stone block: dark grout, blue block face, bright top edge.
        // Corridors are warm brass, so paths and walls never blur together.
        ctx.fillStyle = '#0a0f26';
        ctx.fillRect(px, py, CELL, CELL);
        ctx.fillStyle = seen ? PALETTE.wallSeen : PALETTE.wallDark;
        roundRect(ctx, px + 2, py + 2, CELL - 4, CELL - 4, 4);
        ctx.fill();
        if (light > 0.02) {
          ctx.fillStyle = 'rgba(255,184,77,' + (light * 0.34).toFixed(3) + ')';
          roundRect(ctx, px + 2, py + 2, CELL - 4, CELL - 4, 4);
          ctx.fill();
        }
        ctx.fillStyle = seen ? PALETTE.wallTop : '#2b3a6e';
        ctx.fillRect(px + 4, py + 3, CELL - 8, 5);
      } else {
        ctx.fillStyle = seen ? PALETTE.floorSeen : PALETTE.floor;
        ctx.fillRect(px, py, CELL, CELL);
        if (light > 0.02) {
          ctx.fillStyle = 'rgba(255,196,96,' + (light * 0.5).toFixed(3) + ')';
          ctx.fillRect(px, py, CELL, CELL);
        }
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(px, py, CELL, CELL);
        }
      }
    }
  }

  for (const spike of level.spikes) drawSpikes(ctx, spike);
  if (level.keyCell && !level.keyTaken) drawKey(ctx, level.keyCell.x, level.keyCell.y, game.clock);
  if (level.door && !level.door.open) drawDoor(ctx, level.door.x, level.door.y);
  drawExit(ctx, level.exit.x, level.exit.y, game.clock);
  for (const guard of level.guards) drawGuard(ctx, guard, game.clock);
  drawLanternGlow(ctx, game);
  drawPlayer(ctx, game);
}

function drawSpikes(ctx, spike) {
  const px = cellPx(spike.x);
  const py = cellPy(spike.y);
  ctx.fillStyle = '#0a0f26';
  ctx.fillRect(px + 3, py + CELL - 9, CELL - 6, 6);
  ctx.fillStyle = spike.armed ? PALETTE.steel : '#5a6690';
  for (let i = 0; i < 3; i++) {
    const bx = px + 5 + i * 9;
    ctx.beginPath();
    ctx.moveTo(bx, py + CELL - 8);
    ctx.lineTo(bx + 4, py + (spike.armed ? 9 : 20));
    ctx.lineTo(bx + 8, py + CELL - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawKey(ctx, x, y, clock) {
  const cx = cellPx(x) + CELL / 2;
  const cy = cellPy(y) + CELL / 2 + Math.sin(clock / 320) * 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
  glow.addColorStop(0, 'rgba(255,217,77,0.55)');
  glow.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 26, cy - 26, 52, 52);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 4, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 1, cy + 1);
  ctx.lineTo(cx + 11, cy + 11);
  ctx.moveTo(cx + 6, cy + 6);
  ctx.lineTo(cx + 11, cy + 3);
  ctx.moveTo(cx + 10, cy + 10);
  ctx.lineTo(cx + 14, cy + 6);
  ctx.stroke();
}

function drawDoor(ctx, x, y) {
  const px = cellPx(x);
  const py = cellPy(y);
  ctx.fillStyle = '#6e4a12';
  ctx.fillRect(px + 2, py + 1, CELL - 4, CELL - 2);
  ctx.fillStyle = PALETTE.goldDeep;
  for (let i = 0; i < 3; i++) ctx.fillRect(px + 6 + i * 9, py + 3, 4, CELL - 6);
  ctx.fillStyle = '#3d2806';
  ctx.fillRect(px + 2, py + 6, CELL - 4, 4);
  ctx.fillRect(px + 2, py + CELL - 10, CELL - 4, 4);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(px + CELL / 2, py + CELL / 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2806';
  ctx.beginPath();
  ctx.arc(px + CELL / 2, py + CELL / 2 - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(px + CELL / 2 - 1.4, py + CELL / 2, 2.8, 5);
}

function drawExit(ctx, x, y, clock) {
  const px = cellPx(x);
  const py = cellPy(y);
  const cx = px + CELL / 2;
  const cy = py + CELL / 2;
  // Light pillar so the gate can be spotted across the dark maze.
  const beam = ctx.createLinearGradient(cx, py - 120, cx, py + CELL);
  beam.addColorStop(0, 'rgba(255,217,77,0)');
  beam.addColorStop(1, 'rgba(255,217,77,0.28)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - 11, py - 120, 22, 120 + CELL);
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 74);
  glow.addColorStop(0, 'rgba(255,217,77,0.75)');
  glow.addColorStop(0.45, 'rgba(255,184,77,0.32)');
  glow.addColorStop(1, 'rgba(255,184,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 74, cy - 74, 148, 148);
  // Arch gate.
  ctx.fillStyle = '#fff0b3';
  roundRect(ctx, px + 5, py + 3, CELL - 10, CELL - 3, 10);
  ctx.fill();
  const inner = ctx.createLinearGradient(px, py, px, py + CELL);
  inner.addColorStop(0, '#ffe98a');
  inner.addColorStop(1, '#ffb84d');
  ctx.fillStyle = inner;
  roundRect(ctx, px + 9, py + 7, CELL - 18, CELL - 7, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.goldDeep;
  ctx.lineWidth = 3;
  roundRect(ctx, px + 5, py + 3, CELL - 10, CELL - 3, 10);
  ctx.stroke();
  // Rising sparkles, positions derived from the clock (deterministic).
  ctx.fillStyle = '#fff7d6';
  for (let i = 0; i < 7; i++) {
    const phase = (clock / 900 + i / 7) % 1;
    const sx = cx + Math.sin(i * 2.4 + clock / 500) * 12;
    const sy = py + CELL - phase * 52;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGuard(ctx, guard, clock) {
  const cx = cellPx(guard.px) + CELL / 2;
  const cy = cellPy(guard.py) + CELL / 2 + Math.sin(clock / 260 + guard.index) * 2;
  const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40);
  aura.addColorStop(0, 'rgba(155,92,255,0.5)');
  aura.addColorStop(1, 'rgba(155,92,255,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(cx - 40, cy - 40, 80, 80);
  ctx.fillStyle = PALETTE.violetDark;
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 15, Math.PI, 0);
  for (let i = 0; i <= 4; i++) {
    const wx = cx + 15 - i * 7.5;
    const wy = cy + 14 + (i % 2 === 0 ? 0 : -6);
    ctx.lineTo(wx, wy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.violet;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 5, 3, 0, Math.PI * 2);
  ctx.arc(cx + 5, cy - 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b0f38';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 4, 1.5, 0, Math.PI * 2);
  ctx.arc(cx + 5, cy - 4, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawLanternGlow(ctx, game) {
  const level = game.level;
  const cx = cellPx(level.player.px) + CELL / 2;
  const cy = cellPy(level.player.py) + CELL / 2;
  const radius = level.spec.lantern * CELL;
  const flicker = 1 + Math.sin(game.clock / 130) * 0.03;
  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius * flicker);
  glow.addColorStop(0, 'rgba(255,214,130,0.34)');
  glow.addColorStop(0.55, 'rgba(255,184,77,0.14)');
  glow.addColorStop(1, 'rgba(255,184,77,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawPlayer(ctx, game) {
  const level = game.level;
  const player = level.player;
  if (game.clock < level.invulnUntil && Math.floor(game.clock / 130) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  const cx = cellPx(player.px) + CELL / 2;
  const bob = player.moving ? Math.abs(Math.sin(game.clock / 70)) * 2 : 0;
  const cy = cellPy(player.py) + CELL / 2 - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cellPy(player.py) + CELL - 4, 10, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#0f7a70';
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 15);
  ctx.quadraticCurveTo(cx - 14, cy - 7, cx, cy - 11);
  ctx.quadraticCurveTo(cx + 14, cy - 7, cx + 13, cy + 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy + 15);
  ctx.quadraticCurveTo(cx - 10, cy - 5, cx, cy - 8);
  ctx.quadraticCurveTo(cx + 10, cy - 5, cx + 9, cy + 15);
  ctx.closePath();
  ctx.fill();
  // Head and hood.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(cx, cy - 11, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f7a70';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy - 11, 9, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  // Scarf.
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(cx - 7, cy - 5, 14, 5);
  // Lantern held out front.
  const lx = cx + player.facing * 16;
  const ly = cy + 5;
  ctx.strokeStyle = '#5a3d10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + player.facing * 6, cy + 2);
  ctx.lineTo(lx, ly - 6);
  ctx.stroke();
  ctx.fillStyle = '#3d2806';
  roundRect(ctx, lx - 5, ly - 7, 10, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe98a';
  roundRect(ctx, lx - 3, ly - 5, 6, 9, 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const alpha = 1 - p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(cellPx(p.x - 0.5) + CELL / 2, cellPy(p.y - 0.5) + CELL / 2, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, game) {
  const level = game.level;
  panel(ctx, 16, 14, VIEW_W - 32, 66);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 30px ' + TITLE_FONT;
  ctx.fillText('LANTERN MAZE', 36, 40);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px ' + TITLE_FONT;
  const subtitle = level
    ? 'Level ' + (game.levelIndex + 1) + ' of 3 — ' + level.spec.name
    : 'Find the golden gate';
  ctx.fillText(subtitle, 36, 64);

  const time = level ? game.totalTime : 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 13px ' + TITLE_FONT;
  ctx.fillText('TIME', 640, 30);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 36px ' + MONO_FONT;
  ctx.fillText(formatTime(time), 640, 58);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 13px ' + TITLE_FONT;
  ctx.fillText('STEPS', 1244, 30);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 32px ' + MONO_FONT;
  ctx.fillText(String(level ? level.steps : 0), 1244, 58);
  ctx.textAlign = 'left';
}

function drawSidebar(ctx, game) {
  const level = game.level;
  const x = SIDE_X;
  panel(ctx, x, MAZE_Y - 6, SIDE_W, MAZE_H + 12);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 17px ' + TITLE_FONT;
  ctx.fillText('MAP', x + 16, MAZE_Y + 16);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px ' + TITLE_FONT;
  ctx.fillText('fills as you explore', x + 62, MAZE_Y + 16);
  drawMinimap(ctx, game, x + (SIDE_W - MINIMAP_W) / 2, MAZE_Y + 34);

  let y = MAZE_Y + 34 + MINIMAP_H + 30;
  ctx.font = 'bold 16px ' + TITLE_FONT;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('KEYS', x + 16, y);
  drawKeyIcon(ctx, x + 92, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 22px ' + MONO_FONT;
  ctx.fillText('x ' + level.keys, x + 112, y);
  y += 38;
  ctx.font = 'bold 16px ' + TITLE_FONT;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('LIVES', x + 16, y);
  for (let i = 0; i < 3; i++) drawHeart(ctx, x + 92 + i * 30, y, i < game.lives);
  y += 38;
  ctx.font = 'bold 16px ' + TITLE_FONT;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('BEST', x + 16, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 20px ' + MONO_FONT;
  ctx.fillText(game.best === null ? '--:--' : formatTime(game.best), x + 92, y);

  y += 44;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 16, y - 14);
  ctx.lineTo(x + SIDE_W - 16, y - 14);
  ctx.stroke();
  const legend = [
    ['gate', 'Golden gate — escape'],
    ['key', 'Key opens the door'],
    ['guard', 'Shadow guard — avoid'],
    ['spike', 'Spikes cost +5s'],
  ];
  ctx.font = '15px ' + TITLE_FONT;
  for (const [kind, label] of legend) {
    drawLegendIcon(ctx, kind, x + 26, y);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(label, x + 48, y);
    y += 30;
  }
  y += 12;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '14px ' + TITLE_FONT;
  ctx.fillText('Arrows / WASD / click to move', x + 16, y);
  y += 22;
  ctx.fillText('P pause · R restart · M ' + (isMuted() ? 'unmute' : 'mute'), x + 16, y);
  y += 40;
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 15px ' + TITLE_FONT;
  ctx.fillText('GOAL', x + 16, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '15px ' + TITLE_FONT;
  const goal = !level.door
    ? 'Reach the golden gate'
    : level.door.open
      ? 'To the golden gate!'
      : level.keys > 0
        ? 'Unlock the golden door'
        : 'Find the key, open the door';
  ctx.fillText(goal, x + 16, y + 24);
}

function drawMinimap(ctx, game, ox, oy) {
  const level = game.level;
  const cw = MINIMAP_W / COLS;
  const ch = MINIMAP_H / ROWS;
  ctx.fillStyle = '#0a0f26';
  roundRect(ctx, ox - 4, oy - 4, MINIMAP_W + 8, MINIMAP_H + 8, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (level.revealed[keyOf(x, y)] !== 1) continue;
      ctx.fillStyle = level.grid[keyOf(x, y)] === 1 ? '#3d4f8f' : '#e8b45a';
      ctx.fillRect(ox + x * cw, oy + y * ch, cw + 0.6, ch + 0.6);
    }
  }
  const dot = (cx, cy, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cw, oy + (cy + 0.5) * ch, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (level.keyCell && !level.keyTaken && level.revealed[keyOf(level.keyCell.x, level.keyCell.y)] === 1) {
    dot(level.keyCell.x, level.keyCell.y, '#ffe14d', 3.4);
  }
  if (level.door && !level.door.open) dot(level.door.x, level.door.y, '#ff9a3d', 3.4);
  for (const guard of level.guards) dot(guard.x, guard.y, PALETTE.violet, 3.4);
  dot(level.exit.x, level.exit.y, PALETTE.gold, 4.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (level.player.x + 0.5) * cw, oy + (level.player.y + 0.5) * ch, 4.6, 0, Math.PI * 2);
  ctx.stroke();
  dot(level.player.x, level.player.y, '#ffffff', 3);
}

function drawKeyIcon(ctx, cx, cy) {
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 3, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 1, cy + 1);
  ctx.lineTo(cx + 9, cy + 9);
  ctx.moveTo(cx + 5, cy + 5);
  ctx.lineTo(cx + 9, cy + 2);
  ctx.stroke();
}

function drawHeart(ctx, cx, cy, filled) {
  ctx.fillStyle = filled ? PALETTE.red : '#39477a';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 9);
  ctx.bezierCurveTo(cx - 13, cy - 2, cx - 8, cy - 11, cx, cy - 5);
  ctx.bezierCurveTo(cx + 8, cy - 11, cx + 13, cy - 2, cx, cy + 9);
  ctx.fill();
}

function drawLegendIcon(ctx, kind, cx, cy) {
  if (kind === 'gate') {
    ctx.fillStyle = '#ffe98a';
    roundRect(ctx, cx - 7, cy - 10, 14, 20, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (kind === 'key') {
    drawKeyIcon(ctx, cx, cy);
  } else if (kind === 'guard') {
    ctx.fillStyle = PALETTE.violetDark;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 9, Math.PI, 0);
    ctx.lineTo(cx + 9, cy + 9);
    ctx.lineTo(cx + 4, cy + 5);
    ctx.lineTo(cx, cy + 9);
    ctx.lineTo(cx - 4, cy + 5);
    ctx.lineTo(cx - 9, cy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.violet;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx - 3.5, cy - 3, 2, 0, Math.PI * 2);
    ctx.arc(cx + 3.5, cy - 3, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'spike') {
    ctx.fillStyle = PALETTE.steel;
    for (let i = 0; i < 3; i++) {
      const bx = cx - 10 + i * 7;
      ctx.beginPath();
      ctx.moveTo(bx, cy + 8);
      ctx.lineTo(bx + 3.5, cy - 8);
      ctx.lineTo(bx + 7, cy + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawMessage(ctx, game) {
  if (!game.message || game.clock > game.messageUntil) return;
  ctx.font = 'bold 19px ' + TITLE_FONT;
  const w = ctx.measureText(game.message).width + 44;
  const x = MAZE_X + (MAZE_W - w) / 2;
  const y = MAZE_Y + MAZE_H - 52;
  ctx.fillStyle = 'rgba(10,14,36,0.92)';
  roundRect(ctx, x, y, w, 40, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.message, MAZE_X + MAZE_W / 2, y + 21);
  ctx.textAlign = 'left';
}

function centrePanel(ctx, w, h) {
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 + 24;
  ctx.fillStyle = 'rgba(5,8,22,0.38)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  return { x, y };
}

function drawScreen(ctx, game) {
  const level = game.level;
  ctx.textBaseline = 'middle';
  if (game.screen === 'title') {
    const { x, y } = centrePanel(ctx, 620, 392);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 54px ' + TITLE_FONT;
    ctx.fillText('LANTERN MAZE', VIEW_W / 2, y + 62);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '19px ' + TITLE_FONT;
    const lines = [
      'Your lantern reveals the dark maze as you walk —',
      'the map fills in behind you. Reach the golden gate.',
      '',
      'Level 2 hides a key for the locked door.',
      'Level 3 adds patrolling shadow guards and spikes.',
      'Three lives. Every step and second counts.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 122 + i * 30));
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 24px ' + TITLE_FONT;
    ctx.fillText('Press SPACE to start', VIEW_W / 2, y + 340);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '15px ' + TITLE_FONT;
    ctx.fillText('Arrows / WASD / click a neighbouring cell', VIEW_W / 2, y + 368);
    void x;
  } else if (game.screen === 'paused') {
    const { y } = centrePanel(ctx, 420, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 40px ' + TITLE_FONT;
    ctx.fillText('PAUSED', VIEW_W / 2, y + 70);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '18px ' + TITLE_FONT;
    ctx.fillText('Press P to keep exploring', VIEW_W / 2, y + 128);
  } else if (game.screen === 'clear' && level) {
    const { y } = centrePanel(ctx, 480, 252);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 40px ' + TITLE_FONT;
    ctx.fillText('MAZE CLEARED', VIEW_W / 2, y + 52);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '21px ' + MONO_FONT;
    ctx.fillText(
      'Time ' + formatTime(level.time) + '   Steps ' + level.steps + '   Keys ' + level.keysFound,
      VIEW_W / 2, y + 108,
    );
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '17px ' + TITLE_FONT;
    ctx.fillText(level.spec.name + ' complete', VIEW_W / 2, y + 146);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 21px ' + TITLE_FONT;
    ctx.fillText(
      game.levelIndex >= 2 ? 'Press SPACE for your final time' : 'Press SPACE for the next maze',
      VIEW_W / 2, y + 202,
    );
  } else if (game.screen === 'over') {
    const { y } = centrePanel(ctx, 480, 252);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.red;
    ctx.font = 'bold 40px ' + TITLE_FONT;
    ctx.fillText('THE SHADOWS WIN', VIEW_W / 2, y + 56);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '19px ' + TITLE_FONT;
    ctx.fillText('The lantern goes out in ' + (level ? level.spec.name : 'the maze') + '.', VIEW_W / 2, y + 112);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 21px ' + TITLE_FONT;
    ctx.fillText('Press SPACE to try this maze again', VIEW_W / 2, y + 182);
  } else if (game.screen === 'win') {
    const { y } = centrePanel(ctx, 520, 292);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 44px ' + TITLE_FONT;
    ctx.fillText('YOU ESCAPED!', VIEW_W / 2, y + 58);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '22px ' + MONO_FONT;
    ctx.fillText('Total time ' + formatTime(game.totalTime) + '   Steps ' + game.totalSteps, VIEW_W / 2, y + 122);
    ctx.font = '19px ' + TITLE_FONT;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Best escape: ' + (game.best === null ? '--:--' : formatTime(game.best)), VIEW_W / 2, y + 162);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 21px ' + TITLE_FONT;
    ctx.fillText('Press SPACE to play again', VIEW_W / 2, y + 228);
  }
  ctx.textAlign = 'left';
}
