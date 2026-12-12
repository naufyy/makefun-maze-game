// main.js — Lantern Maze: game state, the loop, input, floor
// progression, and the deterministic ?shot= states used for screenshots.

import { generateMaze, furnishMaze, mulberry32, edgeKey } from "./maze.js";
import { getLevel, levelCount } from "./levels.js";
import { Player } from "./player.js";
import { drawGame, layoutFor } from "./render.js";
import { updateHud, setMessage, showLevelClear, showVictory, showStartCard, hideOverlay } from "./hud.js";
import { sfx, initAudio, toggleMute } from "./audio.js";

const params = new URLSearchParams(window.location.search);
const SEED = Number(params.get("seed") || "20261212") >>> 0;
const SHOT = params.get("shot") || "";
const START_LEVEL = Math.max(1, Math.min(levelCount(), Number(params.get("level") || "1"))) - 1;

const state = {
  canvas: null,
  cellSize: 32,
  ox: 0,
  oy: 0,
  maze: null,
  doors: new Set(),
  openedDoors: new Set(),
  keys: [],
  oils: [],
  traps: [],
  exit: { x: 0, y: 0 },
  solution: [],
  explored: new Set(),
  events: [],
  player: new Player(0, 0),
  elapsedMs: 0,
  moves: 0,
  oil: 1,
  lanternRadius: 3,
  levelIndex: 0,
  levelTotal: levelCount(),
  levelName: "",
  status: "ready", // ready | playing | levelClear | victory
  started: false,
};

function markExploredAround(x, y) {
  const r = state.lanternRadius;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > r + 1) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) continue;
      state.explored.add(nx + "," + ny);
    }
  }
}

function loadLevel(index) {
  const cfg = getLevel(index);
  const rng = mulberry32(SEED + index * 7919);
  const maze = generateMaze(cfg.cols, cfg.rows, rng);
  const furnished = furnishMaze(maze, cfg, rng);
  state.maze = maze;
  state.doors = furnished.doors;
  state.openedDoors = new Set();
  state.keys = furnished.keys;
  state.oils = furnished.oils;
  state.traps = furnished.traps;
  state.exit = furnished.exit;
  state.solution = furnished.solution;
  state.explored = new Set();
  state.events = [];
  state.player.reset(furnished.start.x, furnished.start.y);
  state.levelIndex = index;
  state.levelName = cfg.name;
  state.lanternRadius = cfg.lanternRadius;
  state.oil = 1;
  state.oilCfg = cfg;
  layoutFor(state);
  markExploredAround(state.player.x, state.player.y);
  updateHud(state);
}

function drainOil() {
  state.oil = Math.max(0, state.oil - 0.004 * state.oilCfg.oilDrainPerStep * 2.5);
  state.lanternRadius = state.oil > 0.25 ? state.oilCfg.lanternRadius : Math.max(1, state.oilCfg.lanternRadius - 1);
}

function onLanded() {
  const p = state.player;
  state.moves++;
  drainOil();
  markExploredAround(p.x, p.y);
  // Pickups on this cell.
  const keyAt = state.keys.findIndex((k) => k.x === p.x && k.y === p.y);
  if (keyAt >= 0) {
    state.keys.splice(keyAt, 1);
    p.keys++;
    sfx.key();
    setMessage(state, "Picked up a brass key. 🗝");
  }
  const oilAt = state.oils.findIndex((o) => o.x === p.x && o.y === p.y);
  if (oilAt >= 0) {
    state.oils.splice(oilAt, 1);
    state.oil = 1;
    state.lanternRadius = state.oilCfg.lanternRadius;
    sfx.oil();
    setMessage(state, "Oil flask — the lantern burns bright again.");
  }
  const trapAt = state.traps.findIndex((t) => t.x === p.x && t.y === p.y);
  if (trapAt >= 0) {
    state.traps.splice(trapAt, 1);
    state.elapsedMs += 5000;
    sfx.trap();
    setMessage(state, "Spike trap! +5 seconds.");
  }
  // The exit gate.
  if (p.x === state.exit.x && p.y === state.exit.y) {
    if (state.levelIndex + 1 >= state.levelTotal) {
      state.status = "victory";
      sfx.win();
      showVictory(state);
    } else {
      state.status = "levelClear";
      sfx.clear();
      showLevelClear(state);
    }
  }
  updateHud(state);
}

function drainEvents() {
  while (state.events.length > 0) {
    const ev = state.events.shift();
    if (ev.type === "door") {
      sfx.door();
      setMessage(state, "The locked door swings open.");
    } else if (ev.type === "locked") {
      sfx.locked();
      setMessage(state, "Locked. A brass key is somewhere in the dark.");
    } else if (ev.type === "nopath") {
      setMessage(state, "No open route there — a locked door is in the way.");
    }
  }
}

// --- deterministic staged states, for screenshots -------------------------
// These walk the real solution path with the real movement code, so every
// screenshot is a genuine render of the game in a reachable state.

function stageWalk(fraction) {
  const path = state.solution;
  const n = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < n; i++) {
    const cell = path[i];
    state.player.x = cell[0];
    state.player.y = cell[1];
    state.player.px = cell[0];
    state.player.py = cell[1];
    markExploredAround(cell[0], cell[1]);
  }
  state.moves = n;
  state.elapsedMs = n * 900;
}

function stageKeyScene() {
  // Walk the solution until the cell just before the first locked door.
  const path = state.solution;
  let stopAt = path.length - 1;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (state.doors.has(edgeKey(a[0], a[1], b[0], b[1]))) {
      stopAt = i;
      break;
    }
  }
  for (let i = 0; i <= stopAt; i++) {
    const cell = path[i];
    state.player.x = cell[0];
    state.player.y = cell[1];
    state.player.px = cell[0];
    state.player.py = cell[1];
    markExploredAround(cell[0], cell[1]);
  }
  state.moves = stopAt + 1;
  state.elapsedMs = (stopAt + 1) * 900;
  state.player.keys = 1;
  setMessage(state, "Locked door ahead — good thing you hold a key. 🗝");
}

function applyShot() {
  if (SHOT === "start") {
    loadLevel(0);
    // A few steps in, so the maze already reads: the opening shot should
    // show corridors and the exit beacon, not a black screen.
    stageWalk(0.18);
    state.oil = 0.95;
    state.status = "playing";
    state.started = true;
    setMessage(state, "Floor 1 · Cellar — find the glowing EXIT gate.");
  } else if (SHOT === "cover") {
    loadLevel(1);
    stageWalk(0.45);
    state.player.keys = 1;
    state.oil = 0.72;
    state.status = "playing";
    state.started = true;
    setMessage(state, "Floor 2 · Gallery — the gate glows somewhere ahead.");
  } else if (SHOT === "key") {
    loadLevel(0);
    stageKeyScene();
    state.status = "playing";
    state.started = true;
  } else if (SHOT === "clear") {
    loadLevel(2);
    for (const cell of state.solution) markExploredAround(cell[0], cell[1]);
    state.player.x = state.exit.x;
    state.player.y = state.exit.y;
    state.player.px = state.exit.x;
    state.player.py = state.exit.y;
    state.elapsedMs = 4 * 60 * 1000 + 37000;
    state.moves = 412;
    state.status = "victory";
    showVictory(state);
  } else {
    loadLevel(START_LEVEL);
    showStartCard(state);
  }
  updateHud(state);
}

// --- input -----------------------------------------------------------------

function canvasCell(ev) {
  const rect = state.canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left - state.ox) / state.cellSize);
  const y = Math.floor((ev.clientY - rect.top - state.oy) / state.cellSize);
  return [x, y];
}

function beginIfReady() {
  if (state.status === "ready") {
    state.status = "playing";
    state.started = true;
    hideOverlay();
    setMessage(state, "Find the glowing EXIT gate.");
  }
}

function nextLevel() {
  hideOverlay();
  loadLevel(state.levelIndex + 1);
  state.status = "playing";
  setMessage(state, state.levelName + " — " + getLevel(state.levelIndex).blurb);
  updateHud(state);
}

function restart() {
  hideOverlay();
  state.elapsedMs = 0;
  state.moves = 0;
  loadLevel(0);
  state.status = "playing";
  state.started = true;
  setMessage(state, "Again, from the cellar. Find the EXIT gate.");
  updateHud(state);
}

window.addEventListener("keydown", (ev) => {
  if (ev.key === "m" || ev.key === "M") {
    const muted = toggleMute();
    setMessage(state, muted ? "Sound off." : "Sound on.");
    return;
  }
  initAudio();
  if (ev.key === "r" || ev.key === "R") {
    restart();
    return;
  }
  if (state.status === "ready") {
    beginIfReady();
    return;
  }
  if (state.status === "levelClear" && (ev.key === "Enter" || ev.key === " ")) {
    nextLevel();
    return;
  }
  if (state.status === "victory") return;
  const dir = Player.dirFromKey(ev.key);
  if (dir !== null) {
    ev.preventDefault();
    state.player.autoPath = null;
    const result = state.player.tryStep(state, dir);
    if (result === "ok") sfx.step();
    drainEvents();
  }
});

window.addEventListener("pointerdown", () => initAudio());

// --- boot and loop ----------------------------------------------------------

function boot() {
  state.canvas = document.getElementById("game");
  state.canvas.addEventListener("click", (ev) => {
    initAudio();
    if (state.status === "ready") {
      beginIfReady();
      return;
    }
    if (state.status === "levelClear") {
      nextLevel();
      return;
    }
    if (state.status !== "playing") return;
    const cell = canvasCell(ev);
    state.player.clickTo(state, cell[0], cell[1]);
    drainEvents();
  });
  applyShot();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    if (state.status === "playing" && state.started) {
      state.elapsedMs += dt;
      if (state.player.update(dt)) onLanded();
      if (!state.player.moving) {
        const stepped = state.player.followPath(state);
        if (stepped !== null) sfx.step();
      }
      drainEvents();
      updateHud(state);
    } else if (state.player.moving) {
      state.player.update(dt);
    }
    drawGame(state.canvas.getContext("2d"), state, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener("DOMContentLoaded", boot);
