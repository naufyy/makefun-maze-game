// render.js — everything the player sees on the main canvas:
// stone walls, the lantern's pool of light, fog of war over the
// unvisited dark, the glowing exit gate, keys, oil, traps and doors.

import { NORTH, EAST, SOUTH, WEST, hasWall, edgeKey } from "./maze.js";

const WALL_COLOR = "#3d3357";
const WALL_TOP = "#5a4d80";
const FLOOR_A = "#241f33";
const FLOOR_B = "#221d30";
const DARK = "#0b0912";

function cellCenter(state, x, y) {
  const cs = state.cellSize;
  return [state.ox + (x + 0.5) * cs, state.oy + (y + 0.5) * cs];
}

export function layoutFor(state) {
  const canvas = state.canvas;
  const cs = Math.min(
    Math.floor((canvas.width - 40) / state.maze.cols),
    Math.floor((canvas.height - 40) / state.maze.rows),
  );
  state.cellSize = cs;
  state.ox = Math.floor((canvas.width - cs * state.maze.cols) / 2);
  state.oy = Math.floor((canvas.height - cs * state.maze.rows) / 2);
}

function drawFloorAndWalls(ctx, state) {
  const cs = state.cellSize;
  const maze = state.maze;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = state.ox + x * cs;
      const py = state.oy + y * cs;
      ctx.fillStyle = (x + y) % 2 === 0 ? FLOOR_A : FLOOR_B;
      ctx.fillRect(px, py, cs, cs);
    }
  }
  // Walls as thick strokes on cell borders.
  ctx.strokeStyle = WALL_COLOR;
  ctx.lineWidth = Math.max(3, Math.floor(cs * 0.14));
  ctx.lineCap = "square";
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = state.ox + x * cs;
      const py = state.oy + y * cs;
      ctx.beginPath();
      if (hasWall(maze, x, y, NORTH)) {
        ctx.moveTo(px, py);
        ctx.lineTo(px + cs, py);
      }
      if (hasWall(maze, x, y, WEST)) {
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + cs);
      }
      if (x === maze.cols - 1 && hasWall(maze, x, y, EAST)) {
        ctx.moveTo(px + cs, py);
        ctx.lineTo(px + cs, py + cs);
      }
      if (y === maze.rows - 1 && hasWall(maze, x, y, SOUTH)) {
        ctx.moveTo(px, py + cs);
        ctx.lineTo(px + cs, py + cs);
      }
      ctx.stroke();
    }
  }
  // Highlight the top edge of horizontal walls so corridors read at a glance.
  ctx.strokeStyle = WALL_TOP;
  ctx.lineWidth = 2;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!hasWall(maze, x, y, NORTH)) continue;
      const px = state.ox + x * cs;
      const py = state.oy + y * cs;
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 2);
      ctx.lineTo(px + cs - 2, py + 2);
      ctx.stroke();
    }
  }
}

function drawItems(ctx, state, now) {
  const cs = state.cellSize;
  const pulse = 0.75 + 0.25 * Math.sin(now / 280);
  for (const k of state.keys) {
    const cx = state.ox + (k.x + 0.5) * cs;
    const cy = state.oy + (k.y + 0.5) * cs;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = "#ffd34d";
    ctx.beginPath();
    ctx.arc(cx - cs * 0.08, cy, cs * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx + cs * 0.02, cy - cs * 0.03, cs * 0.26, cs * 0.06);
    ctx.fillRect(cx + cs * 0.2, cy + cs * 0.02, cs * 0.05, cs * 0.12);
    ctx.fillRect(cx + cs * 0.12, cy + cs * 0.02, cs * 0.05, cs * 0.09);
    ctx.restore();
  }
  for (const o of state.oils) {
    const cx = state.ox + (o.x + 0.5) * cs;
    const cy = state.oy + (o.y + 0.5) * cs;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = "#ff9a3d";
    ctx.beginPath();
    ctx.moveTo(cx, cy - cs * 0.2);
    ctx.quadraticCurveTo(cx + cs * 0.16, cy + cs * 0.05, cx, cy + cs * 0.2);
    ctx.quadraticCurveTo(cx - cs * 0.16, cy + cs * 0.05, cx, cy - cs * 0.2);
    ctx.fill();
    ctx.fillStyle = "#ffe6b0";
    ctx.beginPath();
    ctx.arc(cx - cs * 0.05, cy - cs * 0.02, cs * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const t of state.traps) {
    const px = state.ox + t.x * cs;
    const py = state.oy + t.y * cs;
    ctx.fillStyle = "#8a93a6";
    for (let i = 0; i < 3; i++) {
      const bx = px + cs * (0.2 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(bx - cs * 0.09, py + cs * 0.72);
      ctx.lineTo(bx, py + cs * 0.28);
      ctx.lineTo(bx + cs * 0.09, py + cs * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,80,80,0.25)";
    ctx.fillRect(px + 2, py + cs * 0.7, cs - 4, cs * 0.24);
  }
}

function drawDoors(ctx, state) {
  const cs = state.cellSize;
  for (const key of state.doors) {
    if (state.openedDoors.has(key)) continue;
    const parts = key.split("|");
    const a = parts[0].split(",").map(Number);
    const b = parts[1].split(",").map(Number);
    const vertical = a[0] === b[0]; // door spans the shared edge
    let x;
    let y;
    let w;
    let h;
    if (vertical) {
      x = state.ox + Math.max(a[0], b[0]) * cs - 3;
      y = state.oy + Math.min(a[1], b[1]) * cs + 3;
      w = 6;
      h = cs - 6;
    } else {
      x = state.ox + Math.min(a[0], b[0]) * cs + 3;
      y = state.oy + Math.max(a[1], b[1]) * cs - 3;
      w = cs - 6;
      h = 6;
    }
    ctx.fillStyle = "#6b4a1f";
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = "#c9973f";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#2e1d08";
    const bars = vertical ? 3 : 3;
    for (let i = 0; i < bars; i++) {
      if (vertical) ctx.fillRect(x, y + ((i + 1) * h) / 4 - 1, w, 2);
      else ctx.fillRect(x + ((i + 1) * w) / 4 - 1, y, 2, h);
    }
    // Keyhole.
    ctx.fillStyle = "#1c1206";
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.max(2, cs * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawExit(ctx, state, now) {
  const cs = state.cellSize;
  const ex = state.exit;
  const cx = state.ox + (ex.x + 0.5) * cs;
  const cy = state.oy + (ex.y + 0.5) * cs;
  const pulse = 0.7 + 0.3 * Math.sin(now / 350);
  // Beacon column rising from the gate.
  const beam = ctx.createLinearGradient(cx, state.oy, cx, cy);
  beam.addColorStop(0, "rgba(255,230,140,0)");
  beam.addColorStop(1, "rgba(255,230,140," + (0.35 * pulse).toFixed(3) + ")");
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cs * 0.22, state.oy, cs * 0.44, cy - state.oy);
  // The gate itself: two posts and a glowing arch.
  ctx.fillStyle = "#8a6d1f";
  ctx.fillRect(cx - cs * 0.34, cy - cs * 0.34, cs * 0.1, cs * 0.68);
  ctx.fillRect(cx + cs * 0.24, cy - cs * 0.34, cs * 0.1, cs * 0.68);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 0.55);
  glow.addColorStop(0, "rgba(255,240,170," + (0.95 * pulse).toFixed(3) + ")");
  glow.addColorStop(0.6, "rgba(255,200,80," + (0.55 * pulse).toFixed(3) + ")");
  glow.addColorStop(1, "rgba(255,200,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cs * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.font = "bold " + Math.max(11, Math.floor(cs * 0.42)) + "px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", cx, cy - cs * 0.02);
}

function drawPlayer(ctx, state, now) {
  const cs = state.cellSize;
  const p = state.player;
  const cx = state.ox + (p.px + 0.5) * cs;
  const cy = state.oy + (p.py + 0.5) * cs;
  const bob = p.moving ? Math.sin(now / 60) * cs * 0.03 : Math.sin(now / 500) * cs * 0.02;
  // Lantern glow pooled around the bearer.
  const radius = cs * state.lanternRadius * (0.6 + state.oil * 0.4);
  const glow = ctx.createRadialGradient(cx, cy, cs * 0.2, cx, cy, radius);
  glow.addColorStop(0, "rgba(255,210,110,0.55)");
  glow.addColorStop(0.5, "rgba(255,180,80,0.18)");
  glow.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  // Cloaked explorer: hood, face, lantern in hand.
  ctx.fillStyle = "#2f6db3";
  ctx.beginPath();
  ctx.arc(cx, cy + bob, cs * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1d4a80";
  ctx.beginPath();
  ctx.arc(cx, cy + bob - cs * 0.1, cs * 0.2, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#ffe9c4";
  ctx.beginPath();
  ctx.arc(cx, cy + bob - cs * 0.04, cs * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(cx - cs * 0.045, cy + bob - cs * 0.05, cs * 0.02, 0, Math.PI * 2);
  ctx.arc(cx + cs * 0.045, cy + bob - cs * 0.05, cs * 0.02, 0, Math.PI * 2);
  ctx.fill();
  // Lantern swinging at the side.
  const swing = Math.sin(now / 240) * cs * 0.05;
  ctx.strokeStyle = "#c9973f";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + cs * 0.2, cy + bob);
  ctx.lineTo(cx + cs * 0.3 + swing, cy + bob + cs * 0.16);
  ctx.stroke();
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.arc(cx + cs * 0.3 + swing, cy + bob + cs * 0.2, cs * 0.09, 0, Math.PI * 2);
  ctx.fill();
}

function drawFog(ctx, state) {
  const cs = state.cellSize;
  const maze = state.maze;
  const px = state.player.px;
  const py = state.player.py;
  const radius = state.lanternRadius;
  ctx.fillStyle = DARK;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const key = x + "," + y;
      if (state.explored.has(key)) continue;
      // The exit beacon shines through the dark: its column and gate stay
      // visible so the way out is always findable, even unvisited.
      if (x === state.exit.x && y <= state.exit.y) continue;
      const dx = x - px;
      const dy = y - py;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= radius + 0.6) continue; // the lantern reaches this far
      ctx.fillRect(state.ox + x * cs, state.oy + y * cs, cs, cs);
    }
  }
  // Soften the lantern's edge: darkness gathers just past the light.
  const cx = state.ox + (px + 0.5) * cs;
  const cy = state.oy + (py + 0.5) * cs;
  const r = cs * (radius + 1.2);
  const shade = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  shade.addColorStop(0, "rgba(11,9,18,0)");
  shade.addColorStop(1, "rgba(11,9,18,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, state.canvas.width, state.canvas.height);
}

export function drawGame(ctx, state, now) {
  ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
  ctx.fillStyle = "#14101f";
  ctx.fillRect(0, 0, state.canvas.width, state.canvas.height);
  drawFloorAndWalls(ctx, state);
  drawItems(ctx, state, now);
  drawDoors(ctx, state);
  drawExit(ctx, state, now);
  drawPlayer(ctx, state, now);
  drawFog(ctx, state);
}

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext("2d");
  const maze = state.maze;
  const cs = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  const ox = (canvas.width - cs * maze.cols) / 2;
  const oy = (canvas.height - cs * maze.rows) / 2;
  ctx.fillStyle = "#0b0912";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!state.explored.has(x + "," + y)) continue;
      ctx.fillStyle = "#4d4368";
      ctx.fillRect(ox + x * cs, oy + y * cs, Math.ceil(cs), Math.ceil(cs));
    }
  }
  // Exit beacon on the map.
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.arc(ox + (state.exit.x + 0.5) * cs, oy + (state.exit.y + 0.5) * cs, Math.max(3, cs * 0.6), 0, Math.PI * 2);
  ctx.fill();
  // Player dot.
  ctx.fillStyle = "#7db8ff";
  ctx.beginPath();
  ctx.arc(ox + (state.player.px + 0.5) * cs, oy + (state.player.py + 0.5) * cs, Math.max(3, cs * 0.55), 0, Math.PI * 2);
  ctx.fill();
}

export { cellCenter };
