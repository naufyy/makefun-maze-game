// hud.js — the heads-up display: timer, move count, floor, keys and
// oil, the minimap that fills as you go, and the clear / victory cards.

import { drawMinimap } from "./render.js";

function fmtTime(ms) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

export function updateHud(state) {
  const el = (id) => document.getElementById(id);
  el("hud-time").textContent = fmtTime(state.elapsedMs);
  el("hud-moves").textContent = String(state.moves);
  el("hud-floor").textContent = state.levelIndex + 1 + " / " + state.levelTotal;
  el("hud-keys").textContent = "🗝 " + state.player.keys;
  el("hud-oil").style.width = Math.max(0, Math.round(state.oil * 100)) + "%";
  el("hud-oil-text").textContent = state.oil <= 0.25 ? "LOW" : Math.round(state.oil * 100) + "%";
  el("hud-level-name").textContent = state.levelName;
  const map = el("minimap");
  if (map) drawMinimap(map, state);
}

export function setMessage(state, text) {
  const el = document.getElementById("hud-message");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("flash");
  void el.offsetWidth; // restart the flash animation
  el.classList.add("flash");
}

function showOverlay(state, html) {
  const overlay = document.getElementById("overlay");
  overlay.innerHTML = html;
  overlay.classList.remove("hidden");
}

export function hideOverlay() {
  const overlay = document.getElementById("overlay");
  overlay.classList.add("hidden");
  overlay.innerHTML = "";
}

export function showLevelClear(state) {
  showOverlay(
    state,
    '<div class="card">' +
      "<h2>Floor clear!</h2>" +
      "<p>" +
      state.levelName +
      " — the gate opens to the floor below.</p>" +
      '<p class="stats">Time <b>' +
      fmtTime(state.elapsedMs) +
      "</b> · Moves <b>" +
      state.moves +
      "</b></p>" +
      '<p class="hint">Press <b>Enter</b> or click to descend.</p>' +
      "</div>",
  );
}

export function showVictory(state) {
  showOverlay(
    state,
    '<div class="card victory">' +
      "<h2>🕯️ Lantern Maze — Clear!</h2>" +
      "<p>You carried the light through all three floors and out the deep vault.</p>" +
      '<p class="stats">Total time <b>' +
      fmtTime(state.elapsedMs) +
      "</b><br>Moves <b>" +
      state.moves +
      "</b> · Floors <b>" +
      state.levelTotal +
      "</b></p>" +
      '<p class="hint">Press <b>R</b> to run it again.</p>' +
      "</div>",
  );
}

export function showStartCard(state) {
  showOverlay(
    state,
    '<div class="card">' +
      "<h2>🕯️ Lantern Maze</h2>" +
      "<p>Carry your lantern through the dark. Find the glowing <b>EXIT</b> gate — " +
      "the map fills in only where your light has been.</p>" +
      '<p class="stats">WASD / arrows to move · click a cell to walk there · R to restart</p>' +
      '<p class="hint">Keys open locked doors. Oil feeds your lantern. Spikes cost +5s.</p>' +
      '<p class="hint">Press any key or click to begin.</p>' +
      "</div>",
  );
}

export { fmtTime };
